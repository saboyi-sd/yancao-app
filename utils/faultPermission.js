function containsAny(value, keywords) {
  if (!value) return false
  return keywords.some(keyword => value.includes(keyword))
}

export function isFaultAdmin(user = {}) {
  return user.role === 'ADMIN'
}

export function isFaultTeamLeader(user = {}) {
  return [user.classRole, user.groupRole].some(role => role && role.includes('班长'))
}

export function isElectricianUser(user = {}) {
  const teamName = user.classes || user.className || user.class
  return containsAny(user.role, ['electrical', '电工'])
    || containsAny(teamName, ['电工班', '电气组', '电修班'])
    || containsAny(user.groupRole, ['电器管理员', '电气管理员'])
    || containsAny(user.position, ['电工', '电气维修', '电修'])
}

export function isMechanicUser(user = {}) {
  const teamName = user.classes || user.className || user.class
  return containsAny(user.role, ['mechanical', '机修', '维修'])
    || containsAny(teamName, ['维修班', '维修组', '机修班', '机修组'])
    || containsAny(user.groupRole, ['机械管理员'])
    || containsAny(user.position, ['机修工', '维修工', '修理工', '机械维修'])
}
