// Conexão com o WhatsApp (Baileys) usando a sessão salva em whatsapp/auth/.
// A pasta auth/ dá acesso total à conta do WhatsApp: nunca versionar nem copiar.

import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from 'baileys'
import pino from 'pino'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const PASTA_AUTH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'auth')
const logger = pino({ level: process.env.WHATSAPP_LOG_LEVEL || 'silent' })

/**
 * Conecta e resolve com o socket quando a conexão abre.
 * Se `numeroParaParear` vier preenchido e não houver sessão, imprime o código
 * de pareamento para digitar no celular. Reconecta sozinho no "restart required"
 * que o WhatsApp manda logo depois do pareamento.
 */
export async function conectar({ numeroParaParear, timeoutMs = 60_000 } = {}) {
  const { state, saveCreds } = await useMultiFileAuthState(PASTA_AUTH)
  const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }))

  // `me` já é preenchido ao pedir o código; `account` só existe quando o celular confirma
  const pareado = () => Boolean(state.creds.me && state.creds.account)
  if (!pareado() && !numeroParaParear) {
    throw new Error('WhatsApp não está pareado. Rode: node whatsapp/parear.mjs <numero com DDI>')
  }

  return new Promise((resolve, reject) => {
    let codigoPedido = false
    let tentativas = 0
    const timer = setTimeout(
      () => reject(new Error(`Tempo esgotado conectando ao WhatsApp (${timeoutMs / 1000}s)`)),
      timeoutMs,
    )

    const abrir = () => {
      const sock = makeWASocket({
        ...(version ? { version } : {}),
        auth: state,
        logger,
        browser: Browsers.ubuntu('Chrome'),
        markOnlineOnConnect: false,
        syncFullHistory: false,
        // no pareamento, o código morre quando o QR interno expira: dá tempo de digitar
        ...(numeroParaParear ? { qrTimeout: 4 * 60_000 } : {}),
      })
      sock.ev.on('creds.update', saveCreds)

      sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
        if (qr && numeroParaParear && !codigoPedido && !pareado()) {
          codigoPedido = true
          try {
            const codigo = await sock.requestPairingCode(numeroParaParear.replace(/\D/g, ''))
            console.log(`CODIGO_PAREAMENTO: ${codigo.match(/.{1,4}/g).join('-')}`)
            console.log('No celular: WhatsApp > Aparelhos conectados > Conectar um aparelho >')
            console.log('"Conectar com número de telefone" e digite o código acima.')
          } catch (err) {
            clearTimeout(timer)
            reject(err)
          }
        }

        if (connection === 'open') {
          clearTimeout(timer)
          resolve(sock)
        } else if (connection === 'close') {
          const status = lastDisconnect?.error?.output?.statusCode
          // 515 vem logo depois do pareamento; outras quedas (408, 428, 503...) são passageiras
          if (status !== DisconnectReason.loggedOut && pareado() && tentativas++ < 4) {
            setTimeout(abrir, status === DisconnectReason.restartRequired ? 0 : 3000)
          } else {
            clearTimeout(timer)
            const motivo = status === DisconnectReason.loggedOut
              ? 'sessão desconectada pelo celular; pareie de novo'
              : `conexão fechada (status ${status ?? 'desconhecido'})`
            reject(new Error(`WhatsApp: ${motivo}`))
          }
        }
      })
    }

    abrir()
  })
}

/** Fecha a conexão sem deslogar (a sessão continua válida). */
export async function desconectar(sock) {
  await new Promise((r) => setTimeout(r, 3000)) // deixa as últimas confirmações chegarem
  sock.end(undefined)
}
