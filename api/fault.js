import { get, post } from '@/utils/request'

const API = {
  REPORT: '/api/fault/report',
  DETAIL: '/api/fault/detail',
  LIST: '/api/fault/faultListByType',
  LINE_OPTIONS: '/api/fault/line-options',
  DEVICE_ACTION: '/api/fault/repair',
  QUALITY_ACTION: '/api/fault/arrive'
}

export const reportFault = (data) => post(API.REPORT, data)

export const getFaultDetail = (id) => get(API.DETAIL, { id })

export const getFaultListByTypeApi = (params = {}) => get(API.LIST, params)

export const getFaultLineOptions = () => get(API.LINE_OPTIONS)

export const updateFaultStatusApi = (data) => post(API.DEVICE_ACTION, data)

export const updateAdminStatusApi = (data) => post(API.QUALITY_ACTION, data)
