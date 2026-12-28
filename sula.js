const {
  default: makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason
} = require("@whiskeysockets/baileys");
const pino = require("pino");
const settings = require("./settings");

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("session");
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false
  });

  // Pair code: inaomba namba ya mmiliki mara ya kwanza
  if (!sock.authState.creds.registered) {
    const number = settings.ownerNumber.replace(/\D/g, "");
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(number);
        console.log("PAIR CODE YAKO:", code);
        console.log("WhatsApp > Linked Devices > Link with phone number");
      } catch (e) {
        console.log("Imeshindwa kupata pair code:", e.message);
      }
    }, 3000);
  }

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === "open") {
      console.log(settings.botName + " imeunganika ✅");
    }
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) startBot();
      else console.log("Umetolewa, futa folder la session uanze upya.");
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;

    const from = msg.key.remoteJid;
    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      "";
    if (!text.startsWith(settings.prefix)) return;

    const command = text.slice(settings.prefix.length).trim().split(" ")[0].toLowerCase();
    const reply = (t) => sock.sendMessage(from, { text: t }, { quoted: msg });

    if (command === "ping") {
      await reply("🏓 Pong! Bot iko hai.\n" + settings.footer);
    } else if (command === "menu" || command === "help") {
      await reply(
        "🤖 *" + settings.botName + "*\n" +
        "Mmiliki: " + settings.ownerName + "\n\n" +
        settings.prefix + "menu - Orodha hii\n" +
        settings.prefix + "ping - Jaribu bot\n" +
        settings.prefix + "owner - Mmiliki\n\n" +
        settings.footer
      );
    } else if (command === "owner") {
      await reply("👑 Mmiliki: " + settings.ownerName + "\n📱 wa.me/" + settings.ownerNumber);
    }
  });
}

startBot();
