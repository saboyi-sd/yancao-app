<template>
  <view class="container">
    <scroll-view>
      <!-- 请假步骤 -->
      <view class="steps-section">
        <up-steps :current="getCurrentStep()">
          <up-steps-item title="已申请" :desc="leaveInfo.createTime" />
          <up-steps-item :title="getTeamStepTitle()" :desc="getTeamStepDesc()" />
          <up-steps-item :title="getDirectorStepTitle()" :desc="getDirectorStepDesc()" />
        </up-steps>
      </view>

      <!-- 基本信息 -->
      <u-cell-group title="基本信息" title-style="font-size: 16px; font-weight: 500;">
        <u-cell
          title="申请人"
          :value="leaveInfo.userName"
          :border="false"
        />
        <u-cell
          title="请假类型"
          :value="getLeaveTypeText(leaveInfo.leaveType)"
          :border="false"
        />
        <u-cell
          title="请假班次"
          :value="getShiftText(leaveInfo.leaveShiftType)"
          :border="false"
        />
        <u-cell
          title="请假时间"
          :value="`${leaveInfo.startTime} 至 ${leaveInfo.endTime}`"
          :border="false"
        />
        <u-cell
          title="申请时间"
          :value="leaveInfo.createTime"
          :border="false"
        />
      </u-cell-group>


      <!-- 备注 -->
      <u-cell-group title="请假原因" title-style="font-size: 16px; font-weight: 500;">
        <view class="remark-content">
          <text>{{ leaveInfo.remark || '无' }}</text>
        </view>
      </u-cell-group>

      <!-- 审批信息 -->
      <u-cell-group title="审批信息" title-style="font-size: 16px; font-weight: 500;">
        <u-cell
          title="班长审批"
          :value="getStatusText(leaveInfo.teamLeaderApproval?.status) || '未审批'"
          :border="false"
        />
        <u-cell
          title="班长审批意见"
          :value="leaveInfo.teamLeaderApproval?.approveOpinion || '无'"
          :border="false"
        />
        <u-cell
          title="主任审批"
          :value="getStatusText(leaveInfo.directorApproval?.status) || '未审批'"
          :border="false"
        />
        <u-cell
          title="主任审批意见"
          :value="leaveInfo.directorApproval?.approveOpinion || '无'"
          :border="false"
        />
      </u-cell-group>

      <!-- 附件图片 -->
      <u-cell-group v-if="leaveInfo.imageUrls && leaveInfo.imageUrls.length > 0" title="附件图片" title-style="font-size: 16px; font-weight: 500;">
        <view class="image-list">
          <view
            v-for="(image, index) in leaveInfo.imageUrls"
            :key="index"
            class="image-item"
            @click="previewImage(image)"
          >
            <image :src="image" mode="aspectFill"></image>
          </view>
        </view>
      </u-cell-group>

      <!-- 审批操作区域 -->
      <view v-if="canApprove" class="approval-section">
        <u-cell-group title="审批意见" title-style="font-size: 16px; font-weight: 500;">
          <u-textarea
            v-model="approvalRemark"
            placeholder="请输入审批意见（可选）"
            count
            maxlength="200"
            border="none"
            style="margin: 12px;"
          />
        </u-cell-group>

        <view class="approval-buttons">
          <u-button
            type="default"
            text="拒绝"
            @click="handleReject"
            :loading="submitting"
            :disabled="submitting"
          />
          <u-button
            type="primary"
            text="批准"
            @click="handleApprove"
            :loading="submitting"
            :disabled="submitting"
          />
        </view>
      </view>

      <!-- 空白占位 -->
      <view style="height: 30px;"></view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { approveDeptLeave, approveGroupLeave, getLeaveDetail } from '@/api/leave'

const leaveInfo = reactive({
  id: '',
  userName: '',
  leaveType: '',
  startTime: '',
  endTime: '',
  reason: '',
  remark: '',
  status: 'APPLYING',
  createTime: '',
  teamLeaderApproval: {
    approveRole: '',
    status: 'PENDING',
    approveOpinion: '',
    approveTime: '',
    approveUser: ''
  },
  directorApproval: {
   approveRole: '',
    status: 'PENDING',
    approveOpinion: '',
    approveTime: '',
    approveUser: ''
  },
  imageUrls: []
});

const approvalRemark = ref('');
const submitting = ref(false);
const canGroupApprove = ref(false);
const canDeptApprove = ref(false);

// 计算属性：是否可以审批
const canApprove = computed(() => canGroupApprove.value || canDeptApprove.value);

// 请假类型文本映射
const leaveTypeMap = {
  'personal': '事假',
  'sick': '病假',
  'bereavement': '丧假',
  'marriage': '婚假',
  'tanqin': '探亲假',
  'annual': '年假',
  'compensatory': '调休',
  'huli': '护理假',
  'gongshang': '工伤假',
  'other': '其他'
};

// 状态文本映射
const statusMap = {
  'PENDING': '待审批',
  'APPROVED': '已批准',
  'REJECTED': '已拒绝',
  'APPLYING': '审批中',
  'CANCELLED': '已取消'
};

onLoad(async (options) => {
  if (options.id) {
    await loadLeaveDetail(options.id);
  }
});

// 加载请假详情
async function loadLeaveDetail(id) {
  try {
    const result = await getLeaveDetail(id);
    
    // 填充请假信息
    Object.assign(leaveInfo, result.apply);
    leaveInfo.imageUrls = result.imageUrls || [];
    canGroupApprove.value = result.canGroupApprove === true;
    canDeptApprove.value = result.canDeptApprove === true;
    
    // 处理审批信息
    if (result.approvals && Array.isArray(result.approvals)) {
      result.approvals.forEach(approval => {
        if (approval.approveRole === 'GROUP') {
          // 班长审批
          leaveInfo.teamLeaderApproval = {
            approveRole: approval.approveRole || 'GROUP',
            status: approval.approveStatus || 'PENDING',
            approveOpinion: approval.approveOpinion || '',
            approveTime: approval.approveTime || '',
            approveUser: approval.approveUser || ''
          };
        } else if (approval.approveRole === 'DEPT') {
          // 主任审批
          leaveInfo.directorApproval = {
            approveRole: approval.approveRole || 'DEPT',
            status: approval.approveStatus || 'PENDING',
            approveOpinion: approval.approveOpinion || '',
            approveTime: approval.approveTime || '',
            approveUser: approval.approveUser || ''
          };
        }
      });
    }
  } catch (error) {
    // 请求封装已经统一显示错误信息。
  }
}

// 获取请假类型文本
function getLeaveTypeText(typeStr) {
  if (!typeStr) return '';
  const types = typeStr.split(',');
  return types.map(type => leaveTypeMap[type] || type).join('、');
}

function getShiftText(shiftType) {
  const shiftMap = {
    DAY: '白班 08:00 - 16:00',
    MID: '中班 16:00 - 次日00:00',
    NIGHT: '夜班 00:00 - 08:00'
  }
  return shiftMap[shiftType] || '-'
}

// 获取状态文本
function getStatusText(status) {
  return statusMap[status] || status;
}

// 获取当前步骤
function getCurrentStep() {
  if (leaveInfo.directorApproval.status === 'APPROVED') return 2;
  if (leaveInfo.directorApproval.status === 'REJECTED') return 2;
  if (leaveInfo.teamLeaderApproval.status === 'REJECTED') return 1;
  if (leaveInfo.teamLeaderApproval.status === 'APPROVED') return 1;
  return 0;
}

// 获取班长步骤标题
function getTeamStepTitle() {
  const teamStatus = leaveInfo.teamLeaderApproval?.status;
  if (teamStatus === 'PENDING') return '班长审批中';
  if (teamStatus === 'APPROVED') return '班长已批准';
  if (teamStatus === 'REJECTED') return '班长已拒绝';
  return '班长审批';
}

// 获取班长步骤描述
function getTeamStepDesc() {
  const teamStatus = leaveInfo.teamLeaderApproval?.status;
  if (teamStatus !== 'PENDING') return leaveInfo.teamLeaderApproval?.approveTime || '';
  return '';
}

// 获取主任步骤标题
function getDirectorStepTitle() {
  const dirStatus = leaveInfo.directorApproval?.status;
  if (dirStatus === 'APPROVED') return '主任已批准';
  if (dirStatus === 'REJECTED') return '主任已拒绝';
  return '主任审批';
}

// 获取主任步骤描述
function getDirectorStepDesc() {
  const dirStatus = leaveInfo.directorApproval?.status;
  if (dirStatus === 'APPROVED') return leaveInfo.directorApproval?.approveTime || '';
  return '';
}

// 预览图片
function previewImage(currentImage) {
  uni.previewImage({
    current: currentImage,
    urls: leaveInfo.imageUrls
  });
}

// 批准请假
async function handleApprove() {
  if (submitting.value) return;
  
  submitting.value = true;
  
  try {
    const approvalData = {
      approveOpinion: approvalRemark.value,
      approveStatus: 'APPROVED'
    };
    if (canGroupApprove.value) {
      await approveGroupLeave(leaveInfo.id, approvalData);
    } else {
      await approveDeptLeave(leaveInfo.id, approvalData);
    }
    uni.$u.toast('批准成功');
    
    // 刷新页面
    setTimeout(() => {
      loadLeaveDetail(leaveInfo.id);
    }, 500);
  } catch (error) {
    // 请求封装已经统一显示错误信息。
  } finally {
    submitting.value = false;
  }
}

// 拒绝请假
async function handleReject() {
  if (submitting.value) return;
  
  submitting.value = true;
  
  try {
    const rejectionData = {
      approveStatus: 'REJECTED',
      approveOpinion: approvalRemark.value
    };
    if (canGroupApprove.value) {
      await approveGroupLeave(leaveInfo.id, rejectionData);
    } else {
      await approveDeptLeave(leaveInfo.id, rejectionData);
    }
    uni.$u.toast('拒绝成功');
    
    // 刷新页面
    setTimeout(() => {
      loadLeaveDetail(leaveInfo.id);
    }, 500);
  } catch (error) {
    // 请求封装已经统一显示错误信息。
  } finally {
    submitting.value = false;
  }
}
</script>

<style lang="scss" scoped>
.container {
  min-height: 100vh;
  background-color: #f8f8f8;
}

.steps-section {
  background-color: #fff;
  padding: 20px;
  margin-bottom: 16px;
}

.reason-content,
.remark-content {
  padding: 12px;
  line-height: 1.5;
  color: #333;
}

.image-list {
  display: flex;
  flex-wrap: wrap;
  padding: 12px;
  gap: 12px;
}

.image-item {
  width: calc(33.333% - 8px);
  aspect-ratio: 1;
  border-radius: 8px;
  overflow: hidden;
}

.image-item image {
  width: 100%;
  height: 100%;
}

.approval-section {
  margin-top: 20px;
}

.approval-buttons {
  display: flex;
  gap: 16px;
  padding: 20px 16px;
}

.approval-buttons u-button {
  flex: 1;
}
</style>
