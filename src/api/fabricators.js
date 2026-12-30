import { api } from './client'

export const getFabricators = async () => {
  const response = await api.get('/fabricators')
  return response.data
}

export const createFabricator = async (data) => {
  const response = await api.post('/fabricators', data)
  return response.data
}

export const updateFabricator = async (id, data) => {
  const response = await api.put(`/fabricators/${id}`, data)
  return response.data
}
