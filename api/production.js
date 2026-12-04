// api/production.js
import { get, post, postFormData } from '@/utils/request'

export const submitSingleBatch = (data) => {
	return post('/api/work-orders', data)
};

export const getTodayWorkOrders = () => {
	return get('/api/work-orders/today')
}

export const getWorkOrderDetail = (id) => {
	return get(`/api/work-orders/${id}`)
}

export const getWorkOrderDetailByBatch = (batchNo) => {
	return get('/api/work-orders/by-batch', { batchNo })
}

export const getTobaccoAll = () => {
	return get('/api/tobacco-grade/all')
}

export const getTobaccoOptions = (lineCode) => {
	return get('/api/tobacco-grade/options', { lineCode })
}

// 验证批次工单
export const submitMaterialCheck = (data) => {
	return post('/api/verification/save', data)
};

export const approveVerification = (data) => {
	return post('/api/verification/approve', data)
};

export const markVerificationException = (data) => {
	return post('/api/verification/exception', data)
};

export const getVerificationTasks = (batchId) => {
	return get('/api/verification/tasks', { batchId })
};

export const initiateShiftHandover = (workOrderId, data) => {
	return post(`/api/work-orders/${workOrderId}/handover`, data)
};

export const confirmShiftHandover = (workOrderId, handoverId, data) => {
	return post(`/api/work-orders/${workOrderId}/handover/${handoverId}/confirm`, data)
};

export const rejectShiftHandover = (workOrderId, handoverId, data) => {
	return post(`/api/work-orders/${workOrderId}/handover/${handoverId}/reject`, data)
};

// 验证批次工单
export const byBatchIdAndSegment = (batchId, segment) => {
	return get('/api/verification/byBatchIdAndSegment', {batchId:batchId, segment:segment})
};

// 烟沫统计相关API

// 插入烟沫统计数据
export const insertTobaccoDustStats = (data) => {
	return post('/api/tobacco/dust/stats/insert', data)
};

// 根据批次号查询烟沫统计数据
export const queryTobaccoDustStatsByBatchNo = (params) => {
	// 支持对象参数或字符串批次号
	const queryParams = typeof params === 'object' ? params : { batchNo: params };
	return get('/api/tobacco/dust/stats/queryByBatchNo', queryParams)
};



export const getBrandVersion = (brandId) => {
	// 支持对象参数或字符串批次号
	return get('/api/brand-process-config/getBrandVersion', { brandId })
};
