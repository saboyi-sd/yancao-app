<template>
  <view class="pdf-reader-page">
    <web-view v-if="viewerUrl" :src="viewerUrl" />
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

const viewerUrl = ref('')

const safeDecode = (value) => {
  try {
    return decodeURIComponent(value || '')
  } catch (error) {
    return value || ''
  }
}

onLoad((options) => {
  const fileUrl = safeDecode(options.fileUrl)
  const title = safeDecode(options.title) || 'PDF阅读'

  if (!fileUrl) {
    uni.showToast({
      title: '文档地址无效',
      icon: 'none'
    })
    setTimeout(() => {
      uni.navigateBack()
    }, 800)
    return
  }

  uni.setNavigationBarTitle({ title })
  viewerUrl.value = `/hybrid/html/pdfjs/viewer.html?file=${encodeURIComponent(fileUrl)}&title=${encodeURIComponent(title)}`
})
</script>

<style scoped>
.pdf-reader-page {
  width: 100%;
  min-height: 100vh;
  background: #eef2f7;
}
</style>
