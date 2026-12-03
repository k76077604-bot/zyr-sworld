import {projectUrl, publishableKey} from './wall-config.js';

export async function request(path, options = {}, accessToken) {
  if (!projectUrl || !publishableKey) throw new Error('留言墙尚未连接。');
  const response = await fetch(projectUrl.replace(/\/$/, '') + path, {
    ...options,
    headers: {
      apikey: publishableKey,
      ...(accessToken ? {Authorization: 'Bearer ' + accessToken} : {}),
      ...(options.body ? {'Content-Type': 'application/json'} : {}),
      ...options.headers
    },
    cache: 'no-store'
  });
  if (!response.ok) throw new Error('请求失败');
  const body = await response.text();
  return body.trim() ? JSON.parse(body) : null;
}

export const lettersPath = '/rest/v1/guestbook_letters';
export function readLetters(before, token) {
  const query = new URLSearchParams({
    select:'id,name,message,created_at',
    order:'id.desc',
    limit:'51'
  });
  if (before) query.set('id', 'lt.' + before);
  return request(lettersPath + '?' + query, {}, token);
}
