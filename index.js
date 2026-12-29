const express = require('express');
const fs = require('fs');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason
} = require('@whiskeysockets/baileys');
const pino = require('pino');

const app = express();
const PORT = process.env.SERVER_PORT || process.env.PORT || 3000;
const sessions = new Map();

const page = `<!DOCTYPE html>
<html lang="sw">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>IBSAM-MD</title>
<style>
body{font-family:Arial,sans-serif;background:#0b141a;color:#fff;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0}
.box{background:#111b21;padding:30px;border-radius:16px;width:90%;max-width:380px;text-align:center;box-shadow:0 0 25px rgba(0,255,150,.15)}
h1{color:#00e676;margin:0}
p{color:#aebac1;font-size:14px}
input{width:100%;padding:14px;border-radius:10px;border:1px solid #2a3942;background:#202c33;color:#fff;font-size:16px;box-sizing:border-box;text-align:center}
button{width:100%;padding:14px;margin-top:12px;border:0;border-radius:10px;background:#00a884;color:#fff;font-size:16px;font-weight:bold;cursor:pointer}
#result{margin-top:18px;font-size:22px;font-weight:bold;color:#00e676;letter-spacing:2px;word-break:break-all}
.small{font-size:12px}
</style>
</head>
<body>
<div class="box">
<h1>IBSAM-MD</h1>
<p>Ingiza namba yako ya WhatsApp upate pairing code</p>
<input id="num" placeholder="2557XXXXXXXX" inputmode="numeric">
<button onclick="pair()">PATA CODE</button>
<div id="result"></div>
<p class="small">WhatsApp &gt; Linked devices &gt; Link a device &gt; Link with phone number</p>
</div>
<script>
async function pair(){
  var n=document.getElementById('num').value.replace(/[^0-9]/g,'');
  var r=document.getElementById('result');
  if(n.length<10){r.textContent='Namba si sahihi';return;}
  r.textContent='Subiri...';
  try{
    var res=await fetch('/pair?number='+n);
    var data=await res.json();
    r.textContent=data.code||data.message||data.error;
  }catch(e){r.textContent='Imeshindwa, jaribu tena';}
}
</script>
</body>
</html>`;

app.get('/', (req, res) => res.send(page));

async function startSession(number) {
  const existing = sessions.get(number);
  if (existing && (existing.connected || Date.now() - existing.createdAt < 60000)) {
    return existing;
  }
  if (existing) {
    try { existing.sock.end(); } catch {}
    sessions.delete(number);
  }

  const { state, saveCreds } = await useMultiFileAuthState('sessions/' + number);
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    browser: ['Ubuntu', 'Chrome', '20.0.04']
  });

  const entry = { sock, code: null, connected: false, createdAt: Date.now() };
  sessions.set(number, entry);

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') {
      entry.connected = true;
      console.log('✅ Imeunganika:', number);
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      sessions.delete(number);
      if (code === DisconnectReason.loggedOut) {
        fs.rmSync('sessions/' + number, { recursive: true, force: true });
      } else if (entry.connected) {
        setTimeout(() => startSession(number), 3000);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const text = msg.message.conversation ||
      msg.message.extendedTextMessage?.text || '';
    const jid = msg.key.remoteJid;
    if (text === '.ping') {
      await sock.sendMessage(jid, { text: 'Pong! 🏓 IBSAM-MD iko hewani.' });
    }
    if (text === '.menu') {
      await sock.sendMessage(jid, { text: '*IBSAM-MD*\n\n.ping\n.menu' });
    }
  });

  if (!sock.authState.creds.registered) {
    await new Promise(r => setTimeout(r, 2500));
    entry.code = await sock.requestPairingCode(number);
  } else {
    entry.connected = true;
  }
  return entry;
}

app.get('/pair', async (req, res) => {
  const number = String(req.query.number || '').replace(/[^0-9]/g, '');
  if (number.length < 10 || number.length > 15) {
    return res.json({ error: 'Namba si sahihi' });
  }
  try {
    const entry = await startSession(number);
    if (entry.connected && !entry.code) {
      return res.json({ message: 'Tayari umeunganika ✅' });
    }
    const code = entry.code;
    res.json({ code: code.slice(0, 4) + '-' + code.slice(4) });
  } catch (e) {
    console.log('Pair error:', e.message);
    res.json({ error: 'Imeshindwa, jaribu tena' });
  }
});

app.listen(PORT, () => console.log('🌐 IBSAM-MD website iko port', PORT));
