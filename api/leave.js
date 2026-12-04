import { get, post } from '@/utils/request'

export const applyLeave = (data) => post('/api/leave/apply', data)

export const getMyLeaveApplications = () => get('/api/leave/my-applications')

export const getLeaveDetail = (id) => get('/api/leave/detail', { id })

export const getTeamLeaveList = (params) =>
  get('/api/leave/pending-group', params)

export const getDepartmentLeaveList = (params) =>
  get('/api/leave/pending-dept', params)

export const approveGroupLeave = (id, data) =>
  post(`/api/leave/${id}/group-approve`, data)

export const approveDeptLeave = (id, data) =>
  post(`/api/leave/${id}/dept-approve`, data)

export const cancelLeave = (id) => post(`/api/leave/${id}/cancel`)
