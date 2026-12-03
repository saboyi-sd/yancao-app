<template>
  <view class="login-container">
    <!-- 顶部标题区域 -->
    <view class="header">
      <!-- <view class="logo">
        <u-icon name="account-circle" color="#25b579" size="100"></u-icon>
      </view> -->
      <view class="title">欢迎登录</view>
      <view class="subtitle">制丝车间管理系统</view>
    </view>

    <view class="server-settings">
      <view class="server-title">服务器地址</view>
      <view class="server-input-box">
        <input
          v-model="serverAddress"
          class="server-input"
          placeholder="例如 192.168.1.20:8081"
          placeholder-class="server-placeholder"
          confirm-type="done"
          @confirm="saveServerAddress"
        />
      </view>
      <u-button
        text="保存并测试"
        type="primary"
        size="small"
        :loading="serverSaving"
        @click="saveServerAddress"
      />
      <view class="server-hint">手机需和离线电脑连接同一局域网</view>
    </view>

    <!-- 登录表单 -->
    <view class="login-form">
      <u-form :model="form" ref="uFormRef">
        <!-- 账号输入框 -->
        <view class="input-group">
          <u-icon name="account" color="#25b579" size="24"></u-icon>
          <u-input
            v-model="form.account"
            placeholder="请输入工号或手机号"
            :border="false"
            placeholderClass="placeholder"
            :customStyle="{flex: 1, marginLeft: '10rpx'}"
            clearable
          />
        </view>

        <!-- 密码输入框 -->
        <view class="input-group">
          <u-icon name="lock" color="#25b579" size="24"></u-icon>
          <u-input
            v-model="form.password"
            placeholder="请输入密码"
            type="password"
            password
            placeholderClass="placeholder"
            :customStyle="{flex: 1, marginLeft: '10rpx'}"
            clearable
          />
        </view>

        <!-- 登录按钮 -->
        <u-button
          :loading="loading"
          :customStyle="btnStyle"
          shape="circle"
          text="登录"
          type="primary"
          @click="login"
          class="login-btn"
        ></u-button>
      </u-form>

      <!-- 底部链接 -->
      <view class="footer-links">
        <text class="link-text" @click="toForgotPassword">忘记密码</text>
        <text class="divider">|</text>
        <text class="link-text" @click="toRegister">注册账号</text>
      </view>
    </view>

    <!-- 底部版权 -->
    <view class="copyright">
      <text>© 2024 车间管理系统</text>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { loginApi } from '@/api/auth'
import { mqttClient } from '@/utils/MqttService.js'
import {
  getApiUrl,
  getServerOrigin,
  normalizeServerOrigin,
  setServerOrigin
} from '@/utils/serverConfig.js'

const loading = ref(false)
const serverSaving = ref(false)
const serverAddress = ref(getServerOrigin())
const form = reactive({
  account: '',
  password: ''
})

// 按钮样式
const btnStyle = reactive({
  marginTop: '80rpx',
  background: 'linear-gradient(90deg, #25b579, #1d9567)',
  border: 'none',
  height: '90rpx',
  fontSize: '32rpx'
})

// 忘记密码
const toForgotPassword = () => {
  uni.navigateTo({
    url: '/pages/auth/forgot-password'
  })
}

// 注册
const toRegister = () => {
  uni.navigateTo({
    url: '/pages/user/register'
  })
}

const saveServerAddress = () => {
  const normalized = normalizeServerOrigin(serverAddress.value)
  if (!normalized) {
    uni.showToast({ title: '请输入正确的服务器IP和端口', icon: 'none' })
    return
  }

  serverSaving.value = true
  setServerOrigin(normalized)
  serverAddress.value = normalized
  mqttClient.disconnect()
  const testUrl = getApiUrl('/api/health')

  uni.request({
    url: testUrl,
    method: 'GET',
    timeout: 5000,
    success: (res) => {
      if (res.statusCode === 200 && res.data?.code === 200) {
        uni.showToast({ title: '服务器连接成功', icon: 'success' })
      } else {
        uni.showModal({
          title: '服务器响应异常',
          content: `请求地址：${testUrl}\nHTTP状态：${res.statusCode}`,
          showCancel: false
        })
      }
    },
    fail: (err) => {
      const message = err?.errMsg || 'request:fail'
      console.error('服务器连接测试失败:', testUrl, err)
      uni.showModal({
        title: '连接失败',
        content: `请求地址：${testUrl}\n错误信息：${message}`,
        showCancel: false
      })
    },
    complete: () => {
      serverSaving.value = false
    }
  })
}

const connectMqttInBackground = (userId) => {
  mqttClient.connect()
    .then(() => mqttClient.subscribe(`workshop/${userId}/notice`, (message, topic) => {
      console.log('收到个人通知:', message)
      uni.$emit('new-message', { message, topic })
    }))
    .catch((error) => {
      console.warn('MQTT连接失败，不影响登录:', error)
    })
}

// 登录
const login = async () => {
  if (!form.account.trim()) {
    uni.showToast({ title: '请输入工号或手机号', icon: 'none' })
    return
  }
  if (!form.password.trim()) {
    uni.showToast({ title: '请输入密码', icon: 'none' })
    return
  }
  
  loading.value = true
  
  try {
    const res = await loginApi(form)
    const userId = res.userId
    
    // 保存用户信息
    uni.setStorageSync('token', res.token)
    uni.setStorageSync('userId', userId)
    uni.setStorageSync('userInfo', res.userInfo)

    console.log('登录成功:', uni.getStorageSync('userInfo'))
    
    connectMqttInBackground(userId)
    
    // 登录成功提示
    uni.showToast({
      title: '登录成功',
      icon: 'success',
      complete: () => {
        uni.reLaunch({ url: '/pages/user/notice-list' })
      }
    })
    
  } catch (error) {
    uni.showToast({ title: error.message || '登录失败', icon: 'none' })
    console.error('登录失败:', error)
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-container {
  min-height: 100vh;
  background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
  padding: 80rpx 60rpx 40rpx;
  display: flex;
  flex-direction: column;
}

/* 头部样式 */
.header {
  text-align: center;
  margin-bottom: 80rpx;
}

.logo {
  display: flex;
  justify-content: center;
  margin-bottom: 30rpx;
}

.title {
  font-size: 48rpx;
  font-weight: bold;
  color: #333;
  margin-bottom: 10rpx;
}

.subtitle {
  font-size: 28rpx;
  color: #666;
}

/* 表单样式 */
.login-form {
  flex: 1;
}

.server-settings {
  margin-bottom: 30rpx;
  padding: 22rpx;
  background: #fff;
  border: 1rpx solid #e4e7ed;
  border-radius: 12rpx;
}

.server-title {
  margin-bottom: 16rpx;
  color: #303133;
  font-size: 26rpx;
  font-weight: 600;
}

.server-input-box {
  display: flex;
  align-items: center;
  min-height: 80rpx;
  padding: 0 20rpx;
  margin-bottom: 16rpx;
  background: #fff;
  border: 1rpx solid #dcdfe6;
  border-radius: 10rpx;
}

.server-input {
  width: 100%;
  height: 80rpx;
  color: #303133;
  font-size: 28rpx;
}

.server-placeholder {
  color: #b7bcc5;
}

.server-hint {
  margin-top: 12rpx;
  color: #909399;
  font-size: 22rpx;
}

.input-group {
  display: flex;
  align-items: center;
  background: #fff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-bottom: 40rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.05);
  border: 1rpx solid #eee;
}

.input-group:focus-within {
  border-color: #25b579;
  box-shadow: 0 4rpx 12rpx rgba(37, 181, 121, 0.1);
}

.placeholder {
  color: #999;
  font-size: 28rpx;
}

.login-btn {
  box-shadow: 0 8rpx 20rpx rgba(37, 181, 121, 0.3);
  transition: all 0.3s;
}

.login-btn:active {
  transform: scale(0.98);
}

/* 底部链接 */
.footer-links {
  display: flex;
  justify-content: center;
  align-items: center;
  margin-top: 50rpx;
}

.link-text {
  font-size: 26rpx;
  color: #25b579;
  padding: 0 20rpx;
}

.divider {
  color: #ddd;
  font-size: 26rpx;
}

/* 版权信息 */
.copyright {
  text-align: center;
  margin-top: 40rpx;
  padding-top: 40rpx;
  border-top: 1rpx solid #eee;
  color: #999;
  font-size: 24rpx;
}
</style>
