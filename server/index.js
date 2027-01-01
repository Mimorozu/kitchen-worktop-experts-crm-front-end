import express from 'express'
import cors from 'cors'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'
import { fileURLToPath } from 'url'
import * as store from './data.js'
import * as pricing from './pricing.js'
import * as auth from './auth.js'
import * as workflow from './jobWorkflow.js'
import { sendMail } from './mailer.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const uploadsDir = path.join(__dirname, 'uploads')
fs.mkdirSync(uploadsDir, { recursive: true })

const app = express()
app.use(cors())
app.use(express.json())
app.use('/uploads', express.static(uploadsDir))

const PORT = 5000

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  // Random name: the lead id and time are guessable, and the original name is not trusted
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    cb(null, `${crypto.randomBytes(16).toString('hex')}${ext}`)
  }
})

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.pdf']
    cb(null, allowed.includes(path.extname(file.originalname).toLowerCase()))
  }
})

// Public auth routes
app.post('/api/auth/login', auth.login)
app.post('/api/auth/logout', auth.logout)
app.post('/api/auth/verify', auth.verifyEmail)
app.post('/api/auth/forgot', auth.forgotPassword)
app.post('/api/auth/reset', auth.resetPassword)

// Everything below needs a signed-in user
app.use('/api/leads', auth.requireAuth)
app.use('/api/jobs', auth.requireAuth)
app.use('/api/fabricators', auth.requireAuth)
app.use('/api/pricing', auth.requireAuth)

app.get('/api/leads', (req, res) => {
  res.json(store.getAll())
})

app.get('/api/jobs', (req, res) => {
  res.json(store.getJobs())
})

app.get('/api/jobs/:id', (req, res) => {
  const job = store.getJobById(req.params.id)
  if (!job) return res.status(404).json({ message: 'Job not found' })
  res.json(job)
})

// Purchase orders are only added through their own route, never through a job update
app.put('/api/jobs/:id', async (req, res) => {
  const existing = store.getJobById(req.params.id)
  if (!existing) return res.status(404).json({ message: 'Job not found' })
  const changes = { ...(req.body || {}) }
  delete changes.purchaseOrders
  // A job can only be given a fabricator that exists, or none
  if (changes.fabricatorId !== undefined && changes.fabricatorId !== null && !store.getFabricatorById(changes.fabricatorId)) {
    return res.status(400).json({ message: 'Choose a fabricator from the list' })
  }
  // Marking the template done moves a booked job to Templated
  if (changes.templateDone === true && existing.status === 'Booked' && changes.status === undefined) changes.status = 'Templated'
  const check = workflow.checkJobUpdate(existing, changes, store.getJobs())
  if (check.error) return res.status(400).json({ message: check.error })
  const updated = store.updateJob(req.params.id, { ...changes, ...check.data })
  // Install confirmed for the job's current date: tell the fabricator, once per date
  const confirmedToday = changes.cabinetInstallConfirmedFor && changes.cabinetInstallConfirmedFor === updated.cabinetInstallDate
  if (confirmedToday && updated.fabricatorId && updated.installCompletedSentFor !== updated.cabinetInstallDate) {
    const email = workflow.buildInstallCompletedEmail(updated, store.getFabricatorById(updated.fabricatorId))
    if (email) {
      try {
        await sendMail(email)
        store.updateJob(req.params.id, { installCompletedSentFor: updated.cabinetInstallDate })
      } catch (err) {
        console.error('[mail] install completed email failed', err)
      }
    }
  }
  res.json(store.getJobById(req.params.id))
})

app.get('/api/fabricators', (req, res) => {
  res.json(store.getFabricators())
})

app.post('/api/fabricators', (req, res) => {
  const error = workflow.checkFabricator(req.body)
  if (error) return res.status(400).json({ message: error })
  res.status(201).json(store.addFabricator(req.body))
})

app.put('/api/fabricators/:id', (req, res) => {
  if (!store.getFabricatorById(req.params.id)) return res.status(404).json({ message: 'Fabricator not found' })
  const error = workflow.checkFabricator({ ...store.getFabricatorById(req.params.id), ...req.body })
  if (error) return res.status(400).json({ message: error })
  res.json(store.updateFabricator(req.params.id, req.body))
})

app.post('/api/jobs/:id/purchase-orders', (req, res) => {
  const job = store.getJobById(req.params.id)
  if (!job) return res.status(404).json({ message: 'Job not found' })
  const error = workflow.checkPurchaseOrder(req.body)
  if (error) return res.status(400).json({ message: error })
  res.status(201).json(store.addPurchaseOrder(job.id, { subcontractor: req.body.subcontractor.trim() }))
})

app.get('/api/leads/:id', (req, res) => {
  const lead = store.getById(req.params.id)
  if (!lead) return res.status(404).json({ message: 'Lead not found' })
  res.json(lead)
})

app.post('/api/leads', (req, res) => {
  const lead = store.create(req.body)
  res.status(201).json(lead)
})

app.put('/api/leads/:id', (req, res) => {
  const existing = store.getById(req.params.id)
  if (!existing) return res.status(404).json({ message: 'Lead not found' })
  // A first visit date on a new lead moves it to First Visit Booked
  let body = req.body
  if (body.firstVisitDate && body.status === undefined && existing.status === 'New') {
    body = { ...body, status: 'First Visit Booked' }
  }
  const statusError = workflow.checkLeadStatus(existing, body.status)
  if (statusError) return res.status(400).json({ message: statusError })
  // Margin is fixed with the quote once the lead is converted
  const marginChanged = ['costPrice', 'marginRate', 'marginAmount'].some((f) => body[f] !== undefined && body[f] !== existing[f])
  if (existing.status === 'Converted' && marginChanged) return res.status(400).json({ message: 'The margin is locked once the lead is converted to a job' })
  const lead = store.update(req.params.id, body)
  if (!lead) return res.status(404).json({ message: 'Lead not found' })
  res.json(lead)
})

// Turns a quoted lead into a job. The lead leaves the lead board and keeps a link to its job.
app.post('/api/leads/:id/convert', (req, res) => {
  const lead = store.getById(req.params.id)
  if (!lead) return res.status(404).json({ message: 'Lead not found' })
  const error = workflow.checkConvert(lead) || workflow.checkPayment(req.body) || workflow.checkConversionDates(req.body)
  if (error) return res.status(400).json({ message: error })
  res.status(201).json(store.convertLead(req.params.id, {
    paymentAmount: Number(req.body.paymentAmount),
    paymentDate: req.body.paymentDate,
    paymentMethod: req.body.paymentMethod,
    cabinetInstallDate: req.body.cabinetInstallDate
  }))
})

app.delete('/api/leads/:id', (req, res) => {
  const ok = store.remove(req.params.id)
  if (!ok) return res.status(404).json({ message: 'Lead not found' })
  res.status(204).end()
})

app.post('/api/leads/:id/activity', (req, res) => {
  const entry = store.addActivity(req.params.id, req.body.message)
  if (!entry) return res.status(404).json({ message: 'Lead not found' })
  res.status(201).json(entry)
})

// Checks the first bytes of the saved file. Matches the real backend's photos.detectFileType.
const hasImageSignature = (filePath) => {
  const head = Buffer.alloc(12)
  const fd = fs.openSync(filePath, 'r')
  const bytesRead = fs.readSync(fd, head, 0, 12, 0)
  fs.closeSync(fd)
  const h = head.subarray(0, bytesRead)
  if (h.length >= 3 && h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return true
  if (h.length >= 8 && h.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return true
  if (h.length >= 12 && h.subarray(0, 4).toString('ascii') === 'RIFF' && h.subarray(8, 12).toString('ascii') === 'WEBP') return true
  if (h.length >= 5 && h.subarray(0, 5).toString('ascii') === '%PDF-') return true
  return false
}

app.post('/api/leads/:id/photos', upload.single('photo'), (req, res) => {
  if (!store.getById(req.params.id)) return res.status(404).json({ message: 'Lead not found' })
  if (!req.file) return res.status(400).json({ message: 'No valid file uploaded' })
  if (!hasImageSignature(req.file.path)) {
    fs.unlink(req.file.path, () => {})
    return res.status(400).json({ message: 'File must be a JPEG, PNG, WebP or PDF' })
  }
  const photo = store.addPhoto(req.params.id, {
    filename: req.file.originalname.replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 120),
    url: `/uploads/${req.file.filename}`
  })
  res.status(201).json(photo)
})

app.delete('/api/leads/:id/photos/:photoId', (req, res) => {
  const photo = store.removePhoto(req.params.id, req.params.photoId)
  if (!photo) return res.status(404).json({ message: 'Photo not found' })
  const filePath = path.join(uploadsDir, path.basename(photo.url))
  fs.unlink(filePath, () => {})
  res.status(204).end()
})

app.get('/api/pricing', (req, res) => {
  res.json(pricing.getPricing())
})

app.put('/api/pricing', (req, res) => {
  const result = pricing.updatePricing(req.body)
  if (result.error) return res.status(400).json({ message: result.error })
  res.json(result.value)
})

app.listen(PORT, () => {
  console.log(`Mock CRM API running at http://localhost:${PORT}`)
})
