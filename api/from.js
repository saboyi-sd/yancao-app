import { post, get } from '@/utils/request'

//箱皮管理 
export const selectByBoxDate = () => {
    return get('/api/recordBox/get')
}

export const selectBoxContext = date => {
    return get('/api/recordBox/context', { date })
}

export const getBoxRecordDetail = id => {
    return get(`/api/recordBox/settlement/${id}`)
}


export const saveRecordBox = (data) => {
    return post('/api/recordBox/save', data)
}

// 膨化烟丝管理
export const selectByInventory = () => {
    return get('/api/tobacco-inventory/getRecent')
}

export const selectPreviousInventory = (date, shift) => {
    return get('/api/tobacco-inventory/previous', { date, shift })
}

export const selectInventoryContext = (date, shift) => {
    return get('/api/tobacco-inventory/context', { date, shift })
}

export const saveRecordInventory = (data) => {
    return post('/api/tobacco-inventory/save', data)
}

// 残烟丝管理
export const saveDottleInventory = (data) => {
    return post('/api/dottle/save', data)
}

export const selectdottle = (brandId) => {
    return get(`/api/dottle/query`, {brandId: brandId})
}

// 查询每日残烟次掺兑记录
export const queryDayDottle = () => {
    return get('/api/dottle/queryDayDottle')
}
// 查询过期记录
export const queryExpireDottle = () => {
    return get('/api/dottle/queryExpire')
}

// 更新残烟丝库存
export const updateDottleInventory = (data) => {
    return post('/api/dottle/update-inventory', data)
}

