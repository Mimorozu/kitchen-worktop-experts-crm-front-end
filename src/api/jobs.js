import { api } from './client'

export const getAllJobs = async () => {
  const response = await api.get('/jobs')
  return response.data
}

export const getJob = async (id) => {
  const response = await api.get(`/jobs/${id}`)
  return response.data
}

export const updateJob = async (id, jobData) => {
  const response = await api.put(`/jobs/${id}`, jobData)
  return response.data
}

// Turns a lead into a job, recording the payment taken. Returns the new job.
export const convertLead = async (leadId, payment) => {
  const response = await api.post(`/leads/${leadId}/convert`, payment)
  return response.data
}

// Records a purchase order on the job. Returns the new purchase order.
export const createPurchaseOrder = async (jobId, data) => {
  const response = await api.post(`/jobs/${jobId}/purchase-orders`, data)
  return response.data
}
