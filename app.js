// app.js  — Single-file server + client chat app
// Run with: node app.js

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const urlModule = require("url");
const https = require("https");
const httpModule = require("http");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Simple in-memory DB (for demo)
const DB = {
  users: {
    // mainadmin exists by default; password stored in plain for simplicity (dev only!)
    mainadmin: { password: "Sunny2024", role: "admin", messages: [] }
  },
  groups: {}
};

// Serve single HTML/JS page from root (embedded client)
app.get("/", (req, res) => {
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>All-in-One Chat Server</title>
<style>
  :root{font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;}
  body{margin:0;background:#0b1020;color:#e7e9ee}
  header{padding:16px 20px;background:#0f162e;display:flex;justify-content:space-between;align-items:center}
  h1{margin:0;font-size:18px}
  .app{max-width:1000px;margin:20px auto;padding:18px}
  .card{background:#121a36;border:1px solid #243057;border-radius:12px;padding:16px;margin:12px 0}
  input,textarea,select,button{background:#0c1329;color:#e7e9ee;border:1px solid #2a3766;padding:10px;border-radius:8px;font-size:14px}
  button{cursor:pointer;background:#2a6cf0;border:none}
  .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .muted{color:#a9b3d1;font-size:13px}
  .hidden{display:none}
  #chatBox{background:#0c1329;border:1px solid #233056;padding:8px;height:260px;overflow:auto;border-radius:8px}
  .msg{padding:6px;border-bottom:1px dashed rgba(255,255,255,0.03)}
  .success{color:#76f0a1}
  .danger{color:#ff8d8d}
  .mono{font-family:ui-monospace,monospace}
</style>
</head>
<body>
<header><h1>All-in-One Chat Server</h1><div id="whoami" class="muted">Not signed in</div></header>
<div class="app">

  <!-- LOGIN -->
  <section id="loginCard" class="card">
    <h2>Sign in</h2>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div><label>Username</label><input id="loginUser" placeholder="username" /></div>
      <div><label>Password</label><input id="loginPass" type="password" placeholder="password" /></div>
    </div>
    <div class="row" style="margin-top:10px">
      <button id="loginBtn">Sign in</button>
      <div id="loginMsg" class="muted"></div>
    </div>
    <div style="margin-top:8px" class="muted">Note: this demo stores data in-memory on the server (for testing).</div>
  </section>

  <!-- MENU -->
  <section id="menuCard" class="card hidden">
    <h2>Main menu</h2>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">
      <button data-open="accCard">Accounts</button>
      <button data-open="pmCard">Private Messages</button>
      <button data-open="groupsCard">Groups</button>
      <button data-open="downCard">Downloader</button>
      <button data-open="chatCard">Global Chat</button>
      <button id="logoutBtn" style="grid-column:span 2;background:#1f2a50">Sign out</button>
    </div>
  </section>

  <!-- ACCOUNTS -->
  <section id="accCard" class="card hidden">
    <h3>Accounts</h3>
    <div class="muted">Only admins can create users. Only mainadmin can create admins.</div>
    <div class="divider" style="height:10px"></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div>
        <h4>Create User (admin only)</h4>
        <label>Username</label><input id="newUser" />
        <label>Password</label><input id="newUserPass" type="password" />
        <label>Email (optional)</label><input id="newUserEmail" />
        <div class="row" style="margin-top:8px"><button id="createUserBtn">Create User</button><div id="createUserMsg" class="muted"></div></div>
      </div>
      <div>
        <h4>Create Admin (mainadmin only)</h4>
        <label>Username</label><input id="newAdmin" />
        <label>Password</label><input id="newAdminPass" type="password" />
        <label>Email (optional)</label><input id="newAdminEmail" />
        <div class="row" style="margin-top:8px"><button id="createAdminBtn">Create Admin</button><div id="createAdminMsg" class="muted"></div></div>
      </div>
    </div>
  </section>

  <!-- PRIVATE MESSAGES -->
  <section id="pmCard" class="card hidden">
    <h3>Private Messages</h3>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      <div>
        <h4>Send Message</h4>
        <label>Recipient</label><input id="pmTo" />
        <label>Message</label><textarea id="pmText"></textarea>
        <div style="margin-top:8px" class="row"><button id="pmSendBtn">Send</button><div id="pmSendMsg" class="muted"></div></div>
      </div>
      <div>
        <h4>Inbox</h4>
        <div id="inboxList" class="muted">No messages</div>
        <div class="row" style="margin-top:8px"><input id="delMsgIndex" placeholder="# to delete" /><button id="delMsgBtn">Delete</button></div>
        <div id="delMsgNote" class="muted" style="margin-top:8px"></div>
      </div>
    </div>
  </section>

  <!-- GROUPS -->
  <section id="groupsCard" class="card hidden">
    <h3>Groups</h3>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      <div>
        <h4>Create/Join</h4>
        <label>Group Name</label><input id="gName" />
        <label>Privacy</label>
        <select id="gPrivacy"><option value="public">Public</option><option value="private">Private</option></select>
        <div class="row" style="margin-top:8px"><button id="gCreateBtn">Create Group</button><button id="gJoinBtn">Join Public</button><div id="gCreateMsg" class="muted"></div></div>
        <div style="margin-top:12px"><h4>My groups</h4><div id="myGroups" class="muted">None yet.</div></div>
      </div>
      <div>
        <h4>Admin Actions</h4>
        <label>Group</label><input id="gaGroup" />
        <label>Invite user</label><input id="gaInviteUser" /><button id="gaInviteBtn" style="margin-top:8px">Invite</button>
        <div style="margin-top:12px" class="divider"></div>
        <label>Promote</label><input id="gaPromoteUser" /><button id="gaPromoteBtn" style="margin-top:8px">Promote</button>
        <label>Demote</label><input id="gaDemoteUser" /><button id="gaDemoteBtn" style="margin-top:8px">Demote</button>
        <label>Kick</label><input id="gaKickUser" /><button id="gaKickBtn" style="margin-top:8px">Kick</button>
        <div id="gaMsg" class="muted" style="margin-top:8px"></div>
        <div style="margin-top:12px"><h4>Group messages</h4><label>Group</label><input id="gmGroup" /><label>Message</label><textarea id="gmText"></textarea><div class="row" style="margin-top:8px"><button id="gmSendBtn">Send to Group</button><div id="gmMsg" class="muted"></div></div><div style="margin-top:8px"><label>View</label><input id="gvGroup" /><button id="gvBtn">View</button><div id="gvList" class="muted" style="margin-top:6px">None.</div></div></div>
      </div>
    </div>
  </section>

  <!-- DOWNLOADER -->
  <section id="downCard" class="card hidden">
    <h3>Downloader (server fetches & streams file)</h3>
    <label>File URL</label><input id="dlUrl" placeholder="https://example.com/file.png" />
    <div class="row" style="margin-top:8px"><button id="dlBtn">Download</button><div id="dlMsg" class="muted"></div></div>
    <div class="muted" style="margin-top:8px">Server will fetch the URL and stream it back so browser downloads it.</div>
  </section>

  <!-- GLOBAL CHAT -->
  <section id="chatCard" class="card hidden">
    <h3>Global Chat (real-time)</h3>
    <div id="chatBox"></div>
    <div class="row" style="margin-top:8px"><input id="chatInput" placeholder="Type message..." style="flex:1" /><button id="chatSendBtn">Send</button></div>
    <div class="muted" style="margin-top:6px">Messages broadcast to everyone connected to this server.</div>
  </section>

</div>

<script src="/socket.io/socket.io.js"></script>
<script>
(() => {
  // simple helpers
  const $ = sel => document.querySelector(sel);
  const show = id => $(id).classList.remove('hidden');
  const hide = id => $(id).classList.add('hidden');
  const setTxt = (sel, txt, type) => { const el = $(sel); if(!el) return; el.textContent = txt; el.classList.toggle('success', type==='success'); el.classList.toggle('danger', type==='danger'); };

  // session
  let SESSION = { username: null };
  const socket = io();

  function renderWhoAmI(){ $('#whoami').textContent = SESSION.username ? 'Signed in as: ' + SESSION.username : 'Not signed in'; }

  // open panels
  document.querySelectorAll('[data-open]').forEach(b => {
    b.addEventListener('click', ()=> {
      document.querySelectorAll('.card').forEach(c => { /* keep menu hidden only */ });
      // handled elsewhere
    });
  });

  // menu buttons via delegation
  document.addEventListener('click', e => {
    if(e.target.matches('[data-open]') || e.target.matches('button[data-open]')) {
      const id = e.target.getAttribute('data-open');
      if(!id) return;
      document.querySelectorAll('.card').forEach(c => c.classList.add('hidden'));
      $('#menuCard').classList.remove('hidden');
      $('#'+id).classList.remove('hidden');
    }
  });

  // Open via dataset on main menu
  document.querySelectorAll('#menuCard button[data-open]').forEach(btn => {
    btn.addEventListener('click', ()=> {
      const id = btn.getAttribute('data-open');
      document.querySelectorAll('.card').forEach(c => c.classList.add('hidden'));
      $('#menuCard').classList.remove('hidden');
      $('#'+id).classList.remove('hidden');
    });
  });

  // Wiring (API calls)
  async function api(path, data){
    const opt = data ? { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify(data) } : {};
    const res = await fetch(path, opt);
    return res.json();
  }

  // Login (server accepts mainadmin/Sunny2024 or any DB user)
  $('#loginBtn').addEventListener('click', async ()=> {
    const u = $('#loginUser').value.trim();
    const p = $('#loginPass').value;
    if(!u || !p) { setTxt('#loginMsg','Enter both fields','danger'); return; }
    const r = await api('/api/login', { u, p });
    if(r.ok){ SESSION.username = u; renderWhoAmI(); $('#loginCard').classList.add('hidden'); $('#menuCard').classList.remove('hidden'); setTxt('#loginMsg','', ''); }
    else setTxt('#loginMsg', r.error || 'Login failed','danger');
  });

  $('#logoutBtn').addEventListener('click', ()=> {
    SESSION.username = null; renderWhoAmI(); document.querySelectorAll('.card').forEach(c => c.classList.add('hidden')); $('#loginCard').classList.remove('hidden');
  });

  // Create user/admin
  $('#createUserBtn').addEventListener('click', async ()=> {
    const u = $('#newUser').value.trim(); const p = $('#newUserPass').value; const e = $('#newUserEmail').value.trim();
    const r = await api('/api/createUser', { actor: SESSION.username, u, p, e });
    setTxt('#createUserMsg', r.msg || r.error || ''); 
  });
  $('#createAdminBtn').addEventListener('click', async ()=> {
    const u = $('#newAdmin').value.trim(); const p = $('#newAdminPass').value; const e = $('#newAdminEmail').value.trim();
    const r = await api('/api/createAdmin', { actor: SESSION.username, u, p, e });
    setTxt('#createAdminMsg', r.msg || r.error || '');
  });

  // PM send / inbox / delete
  $('#pmSendBtn').addEventListener('click', async ()=> {
    const to = $('#pmTo').value.trim(); const text = $('#pmText').value;
    const r = await api('/api/sendPM', { from: SESSION.username, to, text });
    setTxt('#pmSendMsg', r.msg || r.error || '', r.ok ? 'success' : 'danger');
    await refreshInbox();
  });
  async function refreshInbox(){
    if(!SESSION.username) return;
    const r = await api('/api/inbox', { user: SESSION.username });
    $('#inboxList').textContent = (r.items && r.items.length) ? r.items.map((m,i)=> (i+1)+'. From '+m.from+': '+m.text).join('\\n') : 'No messages.';
  }
  $('#delMsgBtn').addEventListener('click', async ()=> {
    const idx = $('#delMsgIndex').value.trim();
    const r = await api('/api/deleteMsg', { user: SESSION.username, idx });
    setTxt('#delMsgNote', r.msg || r.error || '', r.ok ? 'success' : 'danger');
    await refreshInbox();
  });

  // Groups
  $('#gCreateBtn').addEventListener('click', async ()=> {
    const name = $('#gName').value.trim(); const privacy = $('#gPrivacy').value;
    const r = await api('/api/createGroup', { actor: SESSION.username, name, privacy });
    setTxt('#gCreateMsg', r.msg || r.error || '', r.ok ? 'success' : 'danger');
    await refreshMyGroups();
  });
  $('#gJoinBtn').addEventListener('click', async ()=> {
    const name = $('#gName').value.trim();
    const r = await api('/api/joinGroup', { user: SESSION.username, name });
    setTxt('#gCreateMsg', r.msg || r.error || '', r.ok ? 'success' : 'danger');
    await refreshMyGroups();
  });
  async function refreshMyGroups(){
    if(!SESSION.username) return;
    const r = await api('/api/listGroups', { user: SESSION.username });
    $('#myGroups').textContent = (r.items && r.items.length) ? r.items.join('\\n') : 'None yet.';
  }

  // Group admin actions
  $('#gaInviteBtn').addEventListener('click', async ()=> {
    const group = $('#gaGroup').value.trim(), user = $('#gaInviteUser').value.trim();
    const r = await api('/api/inviteToGroup', { actor: SESSION.username, group, user });
    setTxt('#gaMsg', r.msg || r.error || '', r.ok ? 'success' : 'danger');
    await refreshMyGroups();
  });
  $('#gaPromoteBtn').addEventListener('click', async ()=> {
    const group = $('#gaGroup').value.trim(), user = $('#gaPromoteUser').value.trim();
    const r = await api('/api/promoteGA', { actor: SESSION.username, group, user });
    setTxt('#gaMsg', r.msg || r.error || '', r.ok ? 'success' : 'danger');
  });
  $('#gaDemoteBtn').addEventListener('click', async ()=> {
    const group = $('#gaGroup').value.trim(), user = $('#gaDemoteUser').value.trim();
    const r = await api('/api/demoteGA', { actor: SESSION.username, group, user });
    setTxt('#gaMsg', r.msg || r.error || '', r.ok ? 'success' : 'danger');
  });
  $('#gaKickBtn').addEventListener('click', async ()=> {
    const group = $('#gaGroup').value.trim(), user = $('#gaKickUser').value.trim();
    const r = await api('/api/kickMember', { actor: SESSION.username, group, user });
    setTxt('#gaMsg', r.msg || r.error || '', r.ok ? 'success' : 'danger');
  });

  // Group messaging
  $('#gmSendBtn').addEventListener('click', async ()=> {
    const group = $('#gmGroup').value.trim(), text = $('#gmText').value;
    const r = await api('/api/sendGroupMsg', { user: SESSION.username, group, text });
    setTxt('#gmMsg', r.msg || r.error || '', r.ok ? 'success' : 'danger');
    $('#gmText').value = '';
  });
  $('#gvBtn').addEventListener('click', async ()=> {
    const group = $('#gvGroup').value.trim();
    const r = await api('/api/viewGroupMsgs', { user: SESSION.username, group });
    $('#gvList').textContent = (r.items && r.items.length) ? r.items.join('\\n') : (r.msg || 'None.');
  });

  // Downloader - ask server to fetch and stream
  $('#dlBtn').addEventListener('click', ()=> {
    const url = $('#dlUrl').value.trim();
    if(!url) { setTxt('#dlMsg','Enter URL','danger'); return; }
    // open the /download endpoint which will stream file to browser and prompt save
    // Navigate to the download URL (browser will handle the file save)
    window.location = '/download?url=' + encodeURIComponent(url);
  });

  // Socket.io chat
  socket.on('chat message', (msg) => {
    const box = $('#chatBox');
    const d = document.createElement('div'); d.className='msg'; d.textContent = msg;
    box.appendChild(d); box.scrollTop = box.scrollHeight;
  });
  $('#chatSendBtn').addEventListener('click', ()=> {
    const text = $('#chatInput').value.trim();
    if(!text) return;
    const payload = (SESSION.username||'guest') + ': ' + text;
    socket.emit('chat message', payload);
    $('#chatInput').value = '';
  });

  // initial view
  $('#loginCard').classList.remove('hidden');

  // small helper to keep inbox/groups updated
  setInterval(()=>{ refreshInbox(); refreshMyGroups(); }, 5000);

})();
</script>
</body>
</html>`);
});

// JSON body parsing
app.use(express.json());

// ------------------- API endpoints -------------------

// Login: allows mainadmin/Sunny2024 always OR user in DB (for demo)
app.post("/api/login", (req, res) => {
  const { u, p } = req.body || {};
  if (!u || !p) return res.json({ ok: false, error: "Missing fields" });

  // Hard-coded fallback allowing mainadmin/Sunny2024 always
  if (u === "mainadmin" && p === "Sunny2024") return res.json({ ok: true });

  const user = DB.users[u];
  if (!user) return res.json({ ok: false, error: "Invalid login" });
  if (user.password === p) return res.json({ ok: true });
  return res.json({ ok: false, error: "Invalid login" });
});

// Create user (actor must be admin)
app.post("/api/createUser", (req, res) => {
  const { actor, u, p, e } = req.body || {};
  if (!actor || !DB.users[actor] || DB.users[actor].role !== "admin") return res.json({ error: "Only admins can create users" });
  if (!u || !p) return res.json({ error: "Missing username/password" });
  if (DB.users[u]) return res.json({ error: "User exists" });
  DB.users[u] = { password: p, role: "user", email: e || "", messages: [] };
  return res.json({ msg: `User ${u} created`, ok: true });
});

// Create admin (only mainadmin)
app.post("/api/createAdmin", (req, res) => {
  const { actor, u, p, e } = req.body || {};
  if (actor !== "mainadmin") return res.json({ error: "Only mainadmin can create admins" });
  if (!u || !p) return res.json({ error: "Missing username/password" });
  if (DB.users[u]) return res.json({ error: "User exists" });
  DB.users[u] = { password: p, role: "admin", email: e || "", messages: [] };
  return res.json({ msg: `Admin ${u} created`, ok: true });
});

// Send PM
app.post("/api/sendPM", (req, res) => {
  const { from, to, text } = req.body || {};
  if (!from || !to || !text) return res.json({ error: "Missing fields" });
  if (!DB.users[to]) return res.json({ error: "Recipient does not exist" });
  DB.users[to].messages.push({ from, text });
  return res.json({ msg: `Sent to ${to}`, ok: true });
});

// Inbox
app.post("/api/inbox", (req, res) => {
  const { user } = req.body || {};
  if (!user || !DB.users[user]) return res.json({ items: [] });
  return res.json({ items: DB.users[user].messages || [] });
});

// Delete message (by 1-based index)
app.post("/api/deleteMsg", (req, res) => {
  const { user, idx } = req.body || {};
  if (!user || !DB.users[user]) return res.json({ error: "Invalid user" });
  const i = Number(idx) - 1;
  const msgs = DB.users[user].messages || [];
  if (!(i >= 0 && i < msgs.length)) return res.json({ error: "Invalid message #" });
  const removed = msgs.splice(i, 1)[0];
  DB.users[user].messages = msgs;
  return res.json({ msg: `Deleted message from ${removed.from}`, ok: true });
});

// Create group
app.post("/api/createGroup", (req, res) => {
  const { actor, name, privacy } = req.body || {};
  if (!actor || !DB.users[actor] || DB.users[actor].role !== "admin") return res.json({ error: "Only admins can create groups" });
  if (!name) return res.json({ error: "Group name required" });
  if (DB.groups[name]) return res.json({ error: "Group already exists" });
  DB.groups[name] = { members: [actor], messages: [], privacy: privacy === "public" ? "public" : "private", admins: [actor] };
  return res.json({ msg: `Group ${name} created`, ok: true });
});

// Join public group
app.post("/api/joinGroup", (req, res) => {
  const { user, name } = req.body || {};
  const g = DB.groups[name];
  if (!g) return res.json({ error: "Group does not exist" });
  if (g.members.includes(user)) return res.json({ error: "Already a member" });
  if (g.privacy === "private") return res.json({ error: "Group is private" });
  g.members.push(user);
  return res.json({ msg: `Joined ${name}`, ok: true });
});

// List my groups
app.post("/api/listGroups", (req, res) => {
  const { user } = req.body || {};
  if (!user) return res.json({ items: [] });
  const names = Object.keys(DB.groups).filter(n => DB.groups[n].members.includes(user));
  return res.json({ items: names });
});

// Invite to group
app.post("/api/inviteToGroup", (req, res) => {
  const { actor, group, user } = req.body || {};
  const g = DB.groups[group];
  if (!g) return res.json({ error: "Group does not exist" });
  if (!g.admins.includes(actor)) return res.json({ error: "Admins only" });
  if (!DB.users[user]) return res.json({ error: "User does not exist" });
  if (!g.members.includes(user)) g.members.push(user);
  return res.json({ msg: `Added ${user} to ${group}`, ok: true });
});

// Promote/demote/kick
app.post("/api/promoteGA", (req, res) => {
  const { actor, group, user } = req.body || {}; const g = DB.groups[group];
  if (!g) return res.json({ error: "Group does not exist" });
  if (!g.admins.includes(actor)) return res.json({ error: "Admins only" });
  if (!g.members.includes(user)) return res.json({ error: "User not member" });
  if (!g.admins.includes(user)) g.admins.push(user);
  return res.json({ msg: `${user} promoted`, ok: true });
});
app.post("/api/demoteGA", (req, res) => {
  const { actor, group, user } = req.body || {}; const g = DB.groups[group];
  if (!g) return res.json({ error: "Group does not exist" });
  if (!g.admins.includes(actor)) return res.json({ error: "Admins only" });
  if (!g.admins.includes(user)) return res.json({ error: "User not admin" });
  if (actor === user) return res.json({ error: "Can't demote yourself" });
  g.admins = g.admins.filter(x => x !== user);
  return res.json({ msg: `${user} demoted`, ok: true });
});
app.post("/api/kickMember", (req, res) => {
  const { actor, group, user } = req.body || {}; const g = DB.groups[group];
  if (!g) return res.json({ error: "Group does not exist" });
  if (!g.admins.includes(actor)) return res.json({ error: "Admins only" });
  if (!g.members.includes(user)) return res.json({ error: "User not member" });
  if (g.admins.includes(user)) return res.json({ error: "Can't kick an admin" });
  g.members = g.members.filter(x => x !== user);
  return res.json({ msg: `${user} kicked`, ok: true });
});

// Group messages
app.post("/api/sendGroupMsg", (req, res) => {
  const { user, group, text } = req.body || {};
  const g = DB.groups[group];
  if (!g) return res.json({ error: "Group does not exist" });
  if (!g.members.includes(user)) return res.json({ error: "Not a member" });
  g.messages.push({ from: user, text });
  return res.json({ msg: "Message sent", ok: true });
});
app.post("/api/viewGroupMsgs", (req, res) => {
  const { user, group } = req.body || {};
  const g = DB.groups[group];
  if (!g) return res.json({ error: "Group does not exist" });
  if (!g.members.includes(user)) return res.json({ error: "Not a member" });
  const items = (g.messages || []).map((m, i) => `${i+1}. ${m.from}: ${m.text}`);
  return res.json({ items });
});

// Inbox / delete handled above

// ------------------- Downloader endpoint -------------------
// Server will fetch remote URL and pipe it to the browser so it downloads the file.
// WARNING: this will fetch any URL the server can access — for production you must lock down/validate URLs.
app.get("/download", (req, res) => {
  const remoteUrl = req.query.url;
  if (!remoteUrl) return res.status(400).send("Missing url param");

  try {
    const u = new urlModule.URL(remoteUrl);
    const client = u.protocol === "https:" ? https : httpModule;

    const options = {
      headers: { 'user-agent': 'Node.js Downloader' }
    };

    const remoteReq = client.get(remoteUrl, options, remoteRes => {
      if (remoteRes.statusCode >= 400) {
        res.status(502).send(`Remote returned ${remoteRes.statusCode}`);
        return;
      }

      // attempt to set filename
      let filename = path.basename(u.pathname) || "download";
      const disposition = remoteRes.headers['content-disposition'];
      if (disposition && /filename="?([^"]+)"?/.test(disposition)) {
        filename = disposition.match(/filename="?([^"]+)"?/)[1];
      }

      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      if (remoteRes.headers['content-type']) res.setHeader('Content-Type', remoteRes.headers['content-type']);
      if (remoteRes.headers['content-length']) res.setHeader('Content-Length', remoteRes.headers['content-length']);

      remoteRes.pipe(res);
    });

    remoteReq.on('error', err => {
      res.status(502).send("Error fetching remote: " + err.message);
    });

  } catch (err) {
    return res.status(400).send("Invalid url");
  }
});

// ------------------- Socket.IO -------------------
io.on("connection", socket => {
  console.log("User connected:", socket.id);

  socket.on("chat message", msg => {
    io.emit("chat message", msg); // broadcast to everyone
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

// ------------------- Start -------------------
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(\`Server running at http://localhost:\${PORT}\`));
