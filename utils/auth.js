export function getAuthHeader() {
  const token = uni.getStorageSync('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function getBearerToken() {
  const token = uni.getStorageSync('token');
  return token ? `Bearer ${token}` : '';
}

export function canManageContent() {
  const userInfo = uni.getStorageSync('userInfo') || {};
  return userInfo.role === 'ADMIN'
    || (userInfo.mangerName && userInfo.mangerName !== '成员');
}
import { getCurrentUserInfoApi } from '@/api/auth'


export async function refreshCurrentUserInfo() {
  const userInfo = await getCurrentUserInfoApi()
  if (userInfo) {
    uni.setStorageSync('userInfo', userInfo)
    if (userInfo.userId || userInfo.id) {
      uni.setStorageSync('userId', userInfo.userId || userInfo.id)
    }
  }
  return userInfo
}
