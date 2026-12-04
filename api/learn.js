import { get } from '@/utils/request'

export const getLearnCategories = () => {
  return get('/api/learning/categories', undefined, {
    showLoading: false,
    showError: false
  });
};

export const getLearnResource = (id) => {
    return get(`/api/learning/resource/getByType`, {id: id});
};

export const getLearnById = (id) => {
    return get(`/api/learning/resource/byId`, {id: id});
};
