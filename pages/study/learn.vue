<template>
    <view>
        <view v-if="loading" class="state-container">
            <up-loading-icon mode="circle" color="#409EFF" />
            <text class="state-text">正在加载学习目录...</text>
        </view>
        <view v-else-if="loadError" class="state-container">
            <text class="state-text">学习目录加载失败</text>
            <button class="retry-button" size="mini" @click="loadCategories">重新加载</button>
        </view>
        <up-grid
            v-else
			:border="false"
			column-num="3"  
        >
		<up-grid-item
			v-for="(item, index) in moduleList"
			:key="index"
			@click="handleModuleClick(item)"
		>
		<up-icon
			:customStyle="{paddingTop: 20 + 'rpx'}"
			:name="item.icon" 
			:size="36"  
			color="#000000"  
		></up-icon>
		<text class="grid-text">{{ item.title }}</text>
		</up-grid-item>
        </up-grid>
        <up-toast ref="uToastRef" />
    </view>
</template>

<script setup>  
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { getLearnCategories } from '@/api/learn.js';

const categoryIconMap = {
    DEVICE_MAINTAIN: 'setting',
    OPERATION_RULE: 'file-text',
    POLICY_STUDY: 'bookmark',
    GONGYI: 'grid',
    PROCESS_STUDY: 'grid'
};

const categories = ref([]);
const loading = ref(false);
const loadError = ref(false);

const moduleList = computed(() => {
    const categoryModules = categories.value.map((category) => ({
        key: `category-${category.id}`,
        icon: categoryIconMap[category.categoryCode] || 'file-text',
        title: category.categoryName,
        path: '/pages/study/category-list',
        categoryId: category.id
    }));

    return [
        ...categoryModules,
        {
            key: 'my-exam',
            icon: 'bookmark',
            title: '我的考试',
            path: '/pages/study/my-exam'
        }
    ];
});

// 对 uToast 的引用（可选，用于提示）
const uToastRef = ref(null);  

const loadCategories = async () => {
    if (loading.value) return;

    loading.value = true;
    loadError.value = false;
    try {
        const data = await getLearnCategories();
        categories.value = Array.isArray(data) ? data : [];
    } catch (error) {
        loadError.value = true;
    } finally {
        loading.value = false;
    }
};

onShow(() => {
    loadCategories();
});

// 模块点击事件：跳转对应页面
const handleModuleClick = (item) => {
    if (!item.path) return;

    let url = item.path;

    if (item.categoryId) {
        url += `?categoryId=${item.categoryId}&title=${encodeURIComponent(item.title)}`;
    }

    uni.navigateTo({ url });
};
 
</script>

<style lang="scss">
.state-container {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	min-height: 260rpx;
	gap: 20rpx;
	background: #ffffff;
}

.state-text {
	font-size: 26rpx;
	color: #909399;
}

.retry-button {
	margin: 0;
	color: #409eff;
	background: #ecf5ff;
	border: 1rpx solid #b3d8ff;
}

.grid-text {
	font-size: 14px;
	color: #303133;  // 字体颜色加深，更清晰
	padding: 10rpx 0 20rpx;
	text-align: center;  // 文字居中（避免偏左）
	/* #ifndef APP-PLUS */
	box-sizing: border-box;
	/* #endif */
}

/* 可选：给 grid-item 添加点击反馈 */
::v-deep(.up-grid-item) {
	&:active {
		background-color: #f5f7fa;  // 点击时灰色背景，提升体验
	}
}
</style>
