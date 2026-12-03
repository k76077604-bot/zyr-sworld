import {request, readLetters, lettersPath} from './wall-api.js';

const form = document.querySelector('form');
const panel = document.querySelector('section');
const status = document.querySelector('#status');
const list = document.querySelector('ul');
const more = document.querySelector('#more');
const exportButton = document.querySelector('#export');
let token = null;
let cursor = null;

function logout() {
  token = null;
  cursor = null;
  list.replaceChildren();
  panel.hidden = true;
  form.hidden = false;
  status.textContent = '';
}

form.onsubmit = async event => {
  event.preventDefault();
  const submit = form.querySelector('button');
  submit.disabled = true;
  try {
    const data = await request('/auth/v1/token?grant_type=password', {
      method:'POST',
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    const allowed = await request('/rest/v1/rpc/guestbook_is_admin', {method:'POST', body:'{}'}, data.access_token);
    if (allowed !== true) throw new Error();
    token = data.access_token;
    form.reset();
    form.hidden = true;
    panel.hidden = false;
    await load();
  } catch {
    status.textContent = '登录失败，请检查管理员账号和密码。';
  } finally {
    submit.disabled = false;
  }
};

async function load() {
  const session = token;
  more.disabled = true;
  try {
    const rows = await readLetters(cursor, session);
    if (token !== session) return;
    rows.slice(0,50).forEach(letter => {
      const item = document.createElement('li');
      const name = document.createElement('strong');
      const message = document.createElement('p');
      const button = document.createElement('button');
      name.textContent = letter.name;
      message.textContent = letter.message;
      button.textContent = '删除留言';
      button.onclick = async () => {
        if (!confirm('删除「' + letter.name + '」的这条留言？')) return;
        button.disabled = true;
        try {
          const deleted = await request(lettersPath + '?id=eq.' + letter.id, {
            method:'DELETE', headers:{Prefer:'return=representation'}
          }, token);
          if (!deleted?.length) throw new Error();
          item.remove();
          status.textContent = '留言已删除。';
        } catch {
          status.textContent = '删除失败。请重新登录后重试。';
          button.disabled = false;
        }
      };
      item.append(name,message,button);
      list.append(item);
    });
    cursor = rows.length > 50 ? rows[49].id : null;
    more.hidden = !cursor;
    status.textContent = list.children.length ? '' : '目前还没有留言。';
  } catch {
    status.textContent = '读取留言失败，请重试。';
    more.hidden = false;
  } finally {
    more.disabled = false;
  }
}

function csvCell(value) {
  const safe = /^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"','""') + '"';
}

exportButton.onclick = async () => {
  const session = token;
  exportButton.disabled = true;
  try {
    const parts = ['\uFEFF姓名,留言,时间（UTC）\r\n'];
    let before = null;
    while (true) {
      const rows = await readLetters(before, session);
      if (token !== session) return;
      parts.push(...rows.slice(0,50).map(row =>
        [row.name,row.message,row.created_at].map(csvCell).join(',') + '\r\n'));
      if (rows.length <= 50) break;
      before = rows[49].id;
    }
    const url = URL.createObjectURL(new Blob(parts,{type:'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'yiran-letters.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  } catch {
    status.textContent = '导出失败，请重新登录后重试。';
  } finally {
    exportButton.disabled = false;
  }
};

more.onclick = load;
document.querySelector('#logout').onclick = logout;
