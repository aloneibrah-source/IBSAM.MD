const settings = {
  botName: process.env.BOT_NAME || "IBSAM MD",
  ownerName: process.env.OWNER_NAME || "IBSAM",
  ownerNumber: process.env.OWNER_NUMBER || "255616360461",
  prefix: process.env.PREFIX || ".",
  mode: process.env.MODE || "public",
  autoRead: true,
  footer: "© IBSAM MD"
};
module.exports = settings;
