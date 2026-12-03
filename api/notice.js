import { get, post, put, del } from '@/utils/request'

export const publishNotice = (data) => {
  return post('/api/notice/publish', data)
};

export const listDepartments = (id) => {
  return get('/api/notice/departments', { id })
};

export const listUsers = () => {
  return get('/api/notice/users')
};

export const listNotices = () => {
  return get('/api/notice/list')
};

export const getStats = (id) => {
  return get(`/api/notice/stats/${id}`)
};

export const getPromotionPage = (params) => {
  return get('/api/notice/promotion/page', params)
};

export const getPromotionDetail = (id) => {
  return get(`/api/notice/promotion/${id}`)
};

export const createPromotion = (data) => {
  return post('/api/notice/promotion', data)
};

export const updatePromotion = (id, data) => {
  return put(`/api/notice/promotion/${id}`, data)
};

export const updatePromotionBanner = (id, isBanner) => {
  return put(`/api/notice/promotion/${id}/banner`, { isBanner })
};

export const deletePromotion = (id) => {
  return del(`/api/notice/promotion/${id}`)
};

export const getArticleBanner = () => {
  return get('/api/notice/getArticleBanner');
};

export const getArticleDetail = (id) => {
  return get('/api/notice/getArticleDetail', { id });
};
