import { get, post, put, del } from '@/utils/request'

// 接口路径集中管理
const API = {
  APPLY: '/api/leave/apply',               // 提交请假申请
  DETAIL: '/api/leave/detail',             // 获取请假详情
  TEAM_LIST: '/api/leave/pending-group-approvals',       // 班长获取班组请假列表
  DEPT_LIST: '/api/leave/pending-dept-approvals',       // 主任获取车间请假列表
  deptApprove: '/api/leave/dept-approve',   
  APPROVE: '/api/leave/group-approve',        // 批准请假
  REJECT: '/api/leave/reject',             // 拒绝请假
  CANCEL: '/api/leave/cancel',             // 取消请假
  DELETE: '/api/leave/delete'              // 删除请假
};

/**
 * 提交请假申请
 * @param {Object} data - 请假数据
 * @param {string} data.leaveType - 请假类型，多个用逗号分隔
 * @param {string} data.startTime - 开始时间
 * @param {string} data.endTime - 结束时间
 * @param {string} data.reason - 请假原因
 * @param {string} data.remark - 备注（可选）
 * @param {number} data.applicantId - 申请人ID
 * @param {Array} data.imageUrls - 图片URL数组
 * @returns {Promise<any>}
 */
export const applyLeave = (data) => {
  return post(API.APPLY, data);
};

/**
 * 获取请假详情
 * @param {number} id - 请假ID
 * @returns {Promise<any>}
 */
export const getLeaveDetail = (id) => {
  return get(API.DETAIL, { id });
};

/**
 * 班长获取班组请假列表
 * @param {Object} params - 查询参数
 * @param {string} params.status - 状态过滤
 * @param {number} params.pageNum - 页码
 * @param {number} params.pageSize - 每页数量
 * @param {number} params.teamLeaderId - 班长ID
 * @returns {Promise<any>}
 */
export const getTeamLeaveList = (params) => {
  return get(API.TEAM_LIST, params);
};

/**
 * 主任获取车间请假列表
 * @param {Object} params - 查询参数
 * @param {string} params.status - 状态过滤
 * @param {number} params.pageNum - 页码
 * @param {number} params.pageSize - 每页数量
 * @returns {Promise<any>}
 */
export const getDepartmentLeaveList = (params) => {
  return get(API.DEPT_LIST, params);
};

/**
 * 批准请假
 * @param {Object} data - 批准数据
 * @param {number} data.id - 请假ID
 * @param {number} data.approverId - 审批人ID
 * @param {string} data.approveRemark - 审批备注
 * @returns {Promise<any>}
 */
export const approveLeave = (data) => {
  
  return post(API.APPROVE, data);
};

export const deptApprove = (data) => {
  return post(API.deptApprove, data);
};

/**
 * 拒绝请假
 * @param {Object} data - 拒绝数据
 * @param {number} data.id - 请假ID
 * @param {number} data.approverId - 审批人ID
 * @param {string} data.rejectRemark - 拒绝备注
 * @returns {Promise<any>}
 */
export const rejectLeave = (data) => {
  return post(API.REJECT, data);
};

/**
 * 取消请假
 * @param {number} id - 请假ID
 * @returns {Promise<any>}
 */
export const cancelLeave = (id) => {
  return post(API.CANCEL, { id });
};

/**
 * 删除请假
 * @param {number} id - 请假ID
 * @returns {Promise<any>}
 */
export const deleteLeave = (id) => {
  return del(API.DELETE, { id });
};