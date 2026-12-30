import { createHash } from 'node:crypto'
import {
  CONTRACT_OPENING,
  CONTRACT_PARTIES,
  CONTRACT_SECTIONS,
  CONTRACT_SUBTITLE,
  CONTRACT_TITLE,
  HOST_NAME,
  HOST_REPRESENTATIVE,
  HOST_REPRESENTATIVE_TITLE,
  REVENUE_SHARES,
} from '@/lib/rieng-contract'

export type SignaturePoint = { x: number; y: number }
export type SignatureStroke = SignaturePoint[]

export type SignedContractPdfInput = {
  invitationId: string
  signerFullName: string
  signerCapacity: string
  signerEntity: string
  signerEmail: string
  signatureStrokes: SignatureStroke[]
  signedAt: string
  hostIssuedAt: string
}

type PdfPage = { commands: string[]; y: number }

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const LEFT = 52
const RIGHT = 543

function ascii(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7e]/g, '')
}

function pdfEscape(value: string) {
  return ascii(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

function estimateWidth(text: string, size: number, bold = false) {
  let units = 0
  for (const char of ascii(text)) {
    if (char === ' ') units += 0.28
    else if ('ilI.,:;!|\'`'.includes(char)) units += 0.25
    else if ('mwMW@%&'.includes(char)) units += 0.82
    else if ('frt()[]{}'.includes(char)) units += 0.34
    else if (/[A-Z0-9]/.test(char)) units += bold ? 0.64 : 0.61
    else units += bold ? 0.54 : 0.51
  }
  return units * size
}

function wrapText(text: string, maxWidth: number, size: number, bold = false) {
  const words = ascii(text).trim().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const candidate = line ? line + ' ' + word : word
    if (line && estimateWidth(candidate, size, bold) > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = candidate
    }
  }
  if (line) lines.push(line)
  return lines
}

function color(r: number, g: number, b: number) {
  return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`
}

class ContractLayout {
  pages: PdfPage[] = []
  page!: PdfPage
  pageNumber = 0

  constructor() {
    this.newPage()
  }

  command(value: string) {
    this.page.commands.push(value)
  }

  text(value: string, x: number, y: number, size: number, font: 'F1' | 'F2' = 'F1', rgb = [0.12, 0.15, 0.20]) {
    const safe = pdfEscape(value)
    this.command(`BT /${font} ${size.toFixed(2)} Tf ${color(rgb[0], rgb[1], rgb[2])} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${safe}) Tj ET`)
  }

  line(x1: number, y1: number, x2: number, y2: number, rgb = [0.84, 0.36, 0.10], width = 0.8) {
    this.command(`q ${color(rgb[0], rgb[1], rgb[2])} RG ${width.toFixed(2)} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`)
  }

  rect(x: number, y: number, w: number, h: number, rgb: number[], stroke = false) {
    this.command(`q ${color(rgb[0], rgb[1], rgb[2])} ${stroke ? 'RG' : 'rg'} ${stroke ? '0.8 w' : ''} ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${stroke ? 'S' : 'f'} Q`)
  }

  newPage() {
    this.pageNumber += 1
    this.page = { commands: [], y: 765 }
    this.pages.push(this.page)
    this.rect(0, PAGE_HEIGHT - 48, PAGE_WIDTH, 48, [1, 1, 1])
    this.rect(0, PAGE_HEIGHT - 51, PAGE_WIDTH, 2, [0.91, 0.37, 0.10])
    this.text('RIENG RADIO', LEFT, PAGE_HEIGHT - 29, 13, 'F2', [0.055, 0.075, 0.12])
    this.text('MUSIC HOSTING & DISTRIBUTION', 423, PAGE_HEIGHT - 28, 6.6, 'F2', [0.38, 0.41, 0.46])
    this.line(LEFT, 51, RIGHT, 51, [0.82, 0.84, 0.87], 0.45)
    this.page.y = PAGE_HEIGHT - 75
  }

  ensure(height: number) {
    if (this.page.y - height < 68) this.newPage()
  }

  paragraph(text: string, options: { size?: number; indent?: number; color?: number[]; gap?: number } = {}) {
    const size = options.size ?? 9.2
    const indent = options.indent ?? 0
    const width = RIGHT - LEFT - indent
    const lines = wrapText(text, width, size, false)
    const leading = size * 1.42
    this.ensure(Math.min(lines.length * leading + (options.gap ?? 7), 650))
    for (const line of lines) {
      if (this.page.y < 68) this.newPage()
      this.text(line, LEFT + indent, this.page.y, size, 'F1', options.color ?? [0.18, 0.21, 0.26])
      this.page.y -= leading
    }
    this.page.y -= options.gap ?? 7
  }

  section(heading: string) {
    this.ensure(29)
    this.page.y -= 4
    this.text(heading, LEFT, this.page.y, 10.1, 'F2', [0.055, 0.075, 0.12])
    this.page.y -= 6
    this.line(LEFT, this.page.y, RIGHT, this.page.y, [0.86, 0.87, 0.89], 0.55)
    this.page.y -= 13
  }

  clause(label: string, body: string) {
    const labelLines = wrapText(label, RIGHT - LEFT, 9.2, true)
    const bodyLines = wrapText(body, RIGHT - LEFT - 12, 9.05, false)
    const height = labelLines.length * 12.5 + bodyLines.length * 12.6 + 8
    this.ensure(Math.min(height, 640))
    for (const line of labelLines) {
      if (this.page.y < 68) this.newPage()
      this.text(line, LEFT, this.page.y, 9.2, 'F2', [0.13, 0.16, 0.21])
      this.page.y -= 12.5
    }
    for (const line of bodyLines) {
      if (this.page.y < 68) this.newPage()
      this.text(line, LEFT + 10, this.page.y, 9.05, 'F1', [0.18, 0.21, 0.26])
      this.page.y -= 12.6
    }
    this.page.y -= 5
  }

  revenueTable() {
    const x = LEFT, w = RIGHT - LEFT
    const row1 = 24, row2 = 31, row3 = 31
    this.ensure(row1 + row2 + row3 + 20)
    this.rect(x, this.page.y - row1, w, row1, [0.94, 0.95, 0.97])
    this.text('PARTY', x + 10, this.page.y - 16, 8, 'F2', [0.10, 0.13, 0.18])
    this.text('ROLE UNDER THIS AGREEMENT', x + 150, this.page.y - 16, 8, 'F2', [0.10, 0.13, 0.18])
    this.text('SHARE', x + 435, this.page.y - 16, 8, 'F2', [0.10, 0.13, 0.18])
    let y = this.page.y - row1
    REVENUE_SHARES.forEach((entry, index) => {
      const h = index === 0 ? row2 : row3
      this.rect(x, y - h, w, h, index % 2 === 0 ? [0.96, 0.97, 0.98] : [1, 1, 1])
      this.text(entry.party, x + 10, y - 19, 8.7, 'F2')
      const roleLines = wrapText(entry.role, 267, 8.1)
      roleLines.forEach((line, i) => this.text(line, x + 150, y - 14 - i * 10, 8.1, 'F1'))
      this.text(entry.share, x + 439, y - 19, 9, 'F2', [0.84, 0.31, 0.08])
      y -= h
    })
    this.line(x, y, x + w, y, [0.86, 0.87, 0.89], 0.55)
    this.page.y = y - 14
  }

  addTitle() {
    this.text(CONTRACT_SUBTITLE.toUpperCase(), LEFT, this.page.y, 8, 'F2', [0.86, 0.33, 0.08])
    this.page.y -= 24
    const titleLines = wrapText(CONTRACT_TITLE, RIGHT - LEFT, 20, true)
    titleLines.forEach(line => {
      this.text(line, LEFT, this.page.y, 20, 'F2', [0.055, 0.075, 0.12])
      this.page.y -= 24
    })
    this.text('BETWEEN RIENGRADIO AND BOOMGANG', LEFT, this.page.y, 8, 'F2', [0.40, 0.43, 0.48])
    this.text('EFFECTIVE ON BOOMGANG SIGNATURE', 353, this.page.y, 7.2, 'F2', [0.40, 0.43, 0.48])
    this.page.y -= 12
    this.line(LEFT, this.page.y, RIGHT, this.page.y, [0.90, 0.36, 0.10], 1.6)
    this.page.y -= 16
  }

  signatureBlock(input: SignedContractPdfInput) {
    this.ensure(250)
    this.page.y -= 8
    this.text('SIGNATURE & EXECUTION RECORD', LEFT, this.page.y, 10.1, 'F2', [0.055, 0.075, 0.12])
    this.page.y -= 23
    const x1 = LEFT, x2 = 304, w = 239, top = this.page.y, bottom = top - 202
    this.rect(x1, bottom, w, 202, [0.98, 0.985, 0.99])
    this.rect(x2, bottom, w, 202, [0.98, 0.985, 0.99])
    this.rect(x1, top - 30, w, 30, [0.94, 0.95, 0.97])
    this.rect(x2, top - 30, w, 30, [0.94, 0.95, 0.97])
    this.text('FOR RIENGRADIO (HOST)', x1 + 12, top - 19, 8.2, 'F2', [0.10, 0.13, 0.18])
    this.text('FOR BOOMGANG (ARTIST / LABEL)', x2 + 12, top - 19, 7.8, 'F2', [0.10, 0.13, 0.18])

    let y1 = top - 52
    this.text('Authorised representative', x1 + 12, y1, 7.2, 'F1', [0.42, 0.45, 0.50]); y1 -= 16
    this.text(HOST_REPRESENTATIVE, x1 + 12, y1, 11, 'F2', [0.08, 0.10, 0.14]); y1 -= 16
    this.text(HOST_REPRESENTATIVE_TITLE, x1 + 12, y1, 9.1, 'F1'); y1 -= 15
    this.text(HOST_NAME, x1 + 12, y1, 9.1, 'F2'); y1 -= 19
    this.text('Issued on', x1 + 12, y1, 7, 'F1', [0.42, 0.45, 0.50]); y1 -= 12
    const issuedLines = wrapText(input.hostIssuedAt, w - 24, 8.2, true)
    issuedLines.slice(0, 2).forEach(line => { this.text(line, x1 + 12, y1, 8.2, 'F2'); y1 -= 11 })
    y1 -= 5
    const leftNote = wrapText('Host acceptance is recorded by issuing this Agreement through its official signing link. No separate Host signature is requested.', w - 24, 7.5)
    leftNote.forEach(line => { this.text(line, x1 + 12, y1, 7.5, 'F1', [0.30, 0.33, 0.38]); y1 -= 11 })

    let y2 = top - 52
    const addField = (label: string, value: string) => {
      this.text(label, x2 + 12, y2, 7, 'F1', [0.42, 0.45, 0.50]); y2 -= 12
      const lines = wrapText(value, w - 24, 8.5, true)
      lines.slice(0, 2).forEach(line => { this.text(line, x2 + 12, y2, 8.5, 'F2'); y2 -= 11 })
      y2 -= 3
    }
    addField('Signatory full legal name', input.signerFullName)
    addField('Capacity / authority', input.signerCapacity)
    addField('Entity represented', input.signerEntity)

    const sigBottom = bottom + 22
    this.line(x2 + 12, sigBottom, x2 + w - 12, sigBottom, [0.60, 0.62, 0.66], 0.55)
    this.command('q 0.06 0.07 0.10 RG 1.8 w 1 J 1 j')
    for (const stroke of input.signatureStrokes) {
      if (!stroke.length) continue
      const mapped = stroke.map(point => ({
        x: x2 + 12 + Math.max(0, Math.min(1, point.x)) * (w - 24),
        y: sigBottom + 3 + (1 - Math.max(0, Math.min(1, point.y))) * 34,
      }))
      if (mapped.length === 1) {
        const p = mapped[0]
        this.command(`${p.x.toFixed(2)} ${p.y.toFixed(2)} m ${(p.x + 0.3).toFixed(2)} ${(p.y + 0.3).toFixed(2)} l S`)
      } else {
        this.command(`${mapped[0].x.toFixed(2)} ${mapped[0].y.toFixed(2)} m`)
        for (let i = 1; i < mapped.length; i++) this.command(`${mapped[i].x.toFixed(2)} ${mapped[i].y.toFixed(2)} l`)
        this.command('S')
      }
    }
    this.command('Q')
    this.text('Electronic signature', x2 + 12, bottom + 11, 6.8, 'F1', [0.42, 0.45, 0.50])
    this.page.y = bottom - 18
    this.paragraph(`Signed electronically by ${input.signerFullName} (${input.signerEmail}) on ${input.signedAt}. Signing record: ${input.invitationId}.`, { size: 7.2, color: [0.40, 0.43, 0.48], gap: 2 })
    this.paragraph('The Host representative details are prefilled. The Host confirms its acceptance by issuing this Agreement for electronic execution; BoomGang accepts by signing above.', { size: 7.2, color: [0.40, 0.43, 0.48], gap: 2 })
  }

  build(input: SignedContractPdfInput) {
    this.addTitle()
    this.paragraph(CONTRACT_OPENING, { size: 9.5, gap: 10 })
    this.section('PARTIES')
    this.paragraph(`HOST: ${CONTRACT_PARTIES[0].description}`, { size: 9, gap: 5 })
    this.paragraph(`ARTIST / LABEL: ${CONTRACT_PARTIES[1].description}`, { size: 9, gap: 10 })

    for (const section of CONTRACT_SECTIONS) {
      this.section(section.heading)
      section.clauses.forEach(clause => {
        this.clause(clause.label, clause.text)
        if (clause.label === '2.3 Agreed split') this.revenueTable()
      })
    }
    this.signatureBlock(input)

    this.pages.forEach((page, index) => {
      page.commands.push(`BT /F1 7.2 Tf 0.43 0.45 0.49 rg 1 0 0 1 ${LEFT} 34 Tm (RiengRadio and BoomGang | Music Hosting and Revenue-Sharing Agreement) Tj ET`)
      page.commands.push(`BT /F2 7.2 Tf 0.43 0.45 0.49 rg 1 0 0 1 505 34 Tm (${index + 1}) Tj ET`)
    })
    return serializePdf(this.pages.map(page => page.commands.join('\n')))
  }
}

function serializePdf(contents: string[]): Uint8Array {
  const objects: (Buffer | string)[] = []
  const reserve = () => { objects.push(''); return objects.length }
  const set = (id: number, value: Buffer | string) => { objects[id - 1] = value }
  const catalogId = reserve()
  const pagesId = reserve()
  const regularFontId = reserve()
  const boldFontId = reserve()
  const infoId = reserve()
  const pageIds: number[] = []

  set(regularFontId, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  set(boldFontId, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  set(infoId, `<< /Title (${pdfEscape(CONTRACT_TITLE)}) /Author (RiengRadio) /Subject (Signed BoomGang music hosting agreement) /Creator (RiengRadio contract portal) >>`)

  for (const content of contents) {
    const stream = Buffer.from(content, 'ascii')
    const streamId = reserve()
    set(streamId, Buffer.concat([
      Buffer.from(`<< /Length ${stream.length} >>\nstream\n`, 'ascii'),
      stream,
      Buffer.from('\nendstream', 'ascii'),
    ]))
    const pageId = reserve()
    pageIds.push(pageId)
    set(pageId, `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] /Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${streamId} 0 R >>`)
  }

  set(pagesId, `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`)
  set(catalogId, `<< /Type /Catalog /Pages ${pagesId} 0 R /PageMode /UseNone >>`)

  const chunks: Buffer[] = [Buffer.from('%PDF-1.7\n%RIENGRADIO\n', 'ascii')]
  const offsets: number[] = [0]
  let totalLength = chunks[0].length

  objects.forEach((value, index) => {
    const body = Buffer.isBuffer(value) ? value : Buffer.from(value, 'ascii')
    offsets.push(totalLength)
    const prefix = Buffer.from(`${index + 1} 0 obj\n`, 'ascii')
    const suffix = Buffer.from('\nendobj\n', 'ascii')
    chunks.push(prefix, body, suffix)
    totalLength += prefix.length + body.length + suffix.length
  })

  const xrefOffset = totalLength
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let index = 1; index < offsets.length; index++) {
    xref += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  chunks.push(Buffer.from(xref + trailer, 'ascii'))
  return new Uint8Array(Buffer.concat(chunks))
}

export function createSignedContractPdf(input: SignedContractPdfInput) {
  const pdf = new ContractLayout().build(input)
  const sha256 = createHash('sha256').update(pdf).digest('hex')
  return { pdf, sha256 }
}
