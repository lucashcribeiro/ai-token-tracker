#!/usr/bin/env node
'use strict';

const fs           = require('fs');
const os           = require('os');
const path         = require('path');
const { execSync } = require('child_process');

const C = {
  reset:   '\x1b[0m',
  bold:    '\x1b[1m',
  dim:     '\x1b[2m',
  red:     '\x1b[31m',
  green:   '\x1b[32m',
  yellow:  '\x1b[33m',
  blue:    '\x1b[34m',
  magenta: '\x1b[35m',
  cyan:    '\x1b[36m',
};

const DEFAULT_CTX = 200_000;

// Preços por 1M tokens (USD), input / output. Atualizado: Maio/2026
const PRICES = {
  // Claude 4.x Generation (Active)
  'claude-opus-4-7':   { input: 5.00, output: 25.00 },
  'claude-opus-4-6':   { input: 5.00, output: 25.00 },
  'claude-sonnet-4-6': { input: 3.00, output: 15.00 },
  'claude-haiku-4-5':  { input: 1.00, output:  5.00 },

  // Claude 3.5 Generation (Legacy)
  'claude-3-5-sonnet': { input: 3.00, output: 15.00 },
  'claude-3-5-haiku':  { input: 0.80, output:  4.00 },

  // Claude 3 Generation (Legacy)
  'claude-3-opus':    { input: 15.00, output: 75.00 },
  'claude-3-sonnet':  { input:  3.00, output: 15.00 },
  'claude-3-haiku':   { input:  0.25, output:  1.25 },
};

const EFFORT_COLOR = {
  low:    C.green,
  medium: C.cyan,
  high:   C.yellow,
  xhigh:  C.magenta,
};

// ─── Formatting ──────────────────────────────────────────────────────────────

function fmtNum(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(2) + 'M';
  if (n >= 1_000)     return (n / 1_000).toFixed(1) + 'K';
  return String(n);
}

function fmtCost(usd) {
  if (!usd)       return '$0.00';
  if (usd < 0.01) return '$' + usd.toFixed(4);
  return '$' + usd.toFixed(2);
}

function fmtDuration(ms) {
  if (!ms) return '0s';
  const s = Math.floor(ms / 1000);
  if (s < 60)    return s + 's';
  const m = Math.floor(s / 60);
  if (m < 60)    return m + 'm';
  const h = Math.floor(m / 60);
  return h + 'h' + (m % 60).toString().padStart(2, '0');
}

function progressBar(used, total, width = 10) {
  const pct    = Math.min(1, used / total);
  const filled = Math.round(pct * width);
  const color  = pct < 0.6 ? C.green : pct < 0.85 ? C.yellow : C.red;
  return color + '█'.repeat(filled) + C.dim + '░'.repeat(width - filled) + C.reset
    + ' ' + color + (pct * 100).toFixed(0) + '%' + C.reset;
}

function fmtPrice(p) {
  const i = p.input  >= 1 ? '$' + p.input.toFixed(0)  : '$' + p.input.toFixed(2);
  const o = p.output >= 1 ? '$' + p.output.toFixed(0) : '$' + p.output.toFixed(2);
  return `${i}/${o}/M`;
}

// ─── Lookups ─────────────────────────────────────────────────────────────────

function getPrice(modelId) {
  if (!modelId) return null;
  if (PRICES[modelId]) return PRICES[modelId];
  // Normaliza formato Bedrock: 'anthropic.claude-4-6-sonnet' → 'claude-sonnet-4-6'
  const normalized = modelId
    .replace(/^anthropic\./, '')
    .replace(/^(claude)-(\d[\d-]*)-([a-z]+)/, '$1-$3-$2');
  if (PRICES[normalized]) return PRICES[normalized];
  const key = Object.keys(PRICES).find(k =>
    modelId.includes(k) || k.includes(modelId) ||
    normalized.includes(k) || k.includes(normalized)
  );
  return key ? PRICES[key] : null;
}

function coerceEffort(v) {
  if (!v) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'object') {
    return v.level || v.name || v.value || v.type || v.id || null;
  }
  return null;
}

function getEffort(inp) {
  for (const c of [inp?.effort, inp?.model?.effort, inp?.effortLevel, inp?.model?.effortLevel]) {
    const v = coerceEffort(c);
    if (v) return v;
  }
  try {
    const s = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude', 'settings.json'), 'utf8'));
    return coerceEffort(s.effortLevel);
  } catch { return null; }
}

// ─── Git ─────────────────────────────────────────────────────────────────────

function getGitInfo(cwd) {
  let raw;
  try {
    raw = execSync('git status --porcelain --branch', {
      stdio: ['ignore', 'pipe', 'ignore'], cwd, timeout: 400,
    }).toString();
  } catch { return null; }

  const [header, ...rest] = raw.split('\n');
  let branch = null, ahead = 0, behind = 0;

  if (header.startsWith('## ')) {
    const body = header.slice(3);
    if (body.startsWith('HEAD (no branch)')) {
      branch = '(detached)';
    } else if (body.startsWith('No commits yet on ')) {
      branch = body.slice('No commits yet on '.length).trim();
    } else {
      const dots = body.indexOf('...');
      branch = (dots >= 0 ? body.slice(0, dots) : body.split(' ')[0]).trim();
      const m = body.match(/\[(.+?)\]$/);
      if (m) {
        const a = m[1].match(/ahead (\d+)/);
        const b = m[1].match(/behind (\d+)/);
        ahead  = a ? parseInt(a[1], 10) : 0;
        behind = b ? parseInt(b[1], 10) : 0;
      }
    }
  }
  const dirty = rest.filter(l => l.trim()).length;
  return { branch, ahead, behind, dirty };
}

// ─── Transcript ──────────────────────────────────────────────────────────────

function readTranscript(transcriptPath) {
  const out = { ctxUsed: 0, lastTurnTokens: 0, rawIn: 0, cacheWrite: 0, cacheRead: 0, outputTotal: 0 };
  if (!transcriptPath) return out;

  let text;
  try { text = fs.readFileSync(transcriptPath, 'utf8'); }
  catch { return out; }

  const lines = text.trimEnd().split('\n');
  let foundLast = false;

  for (let i = lines.length - 1; i >= 0; i--) {
    let u;
    try { u = JSON.parse(lines[i])?.message?.usage; }
    catch { continue; }
    if (!u) continue;

    const inp   = u.input_tokens                || 0;
    const cwIn  = u.cache_creation_input_tokens || 0;
    const crIn  = u.cache_read_input_tokens     || 0;
    const outT  = u.output_tokens               || 0;

    if (!foundLast) {
      out.ctxUsed        = inp + cwIn + crIn + outT;
      out.lastTurnTokens = inp + outT; // tokens "novos" do último turno (sem releituras de cache)
      foundLast = true;
    }
    out.rawIn       += inp;
    out.cacheWrite  += cwIn;
    out.cacheRead   += crIn;
    out.outputTotal += outT;
  }
  return out;
}

// ─── Stdin ───────────────────────────────────────────────────────────────────

function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    if (process.stdin.isTTY) return resolve('');
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', c => (data += c));
    process.stdin.on('end',  () => resolve(data));
  });
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const raw = await readStdin();
  let inp = {};
  try { inp = JSON.parse(raw); } catch { /* ignore */ }

  // Debug: ative com CLAUDE_STATUSLINE_DEBUG=1 pra ver o payload real
  if (process.env.CLAUDE_STATUSLINE_DEBUG) {
    try { fs.writeFileSync('/tmp/claude-statusline-input.json', raw); } catch {}
  }

  const modelName  = inp?.model?.display_name || inp?.model?.id || 'unknown';
  const modelId    = inp?.model?.id || '';
  const price      = getPrice(modelId);
  const effort     = getEffort(inp);
  const cost       = inp?.cost?.total_cost_usd     || 0;
  const durationMs = inp?.cost?.total_duration_ms  || 0;
  const linesAdd   = inp?.cost?.total_lines_added   || 0;
  const linesRem   = inp?.cost?.total_lines_removed || 0;
  const cwd        = inp?.workspace?.current_dir   || inp?.cwd || process.cwd();
  const projectDir = inp?.workspace?.project_dir   || cwd;
  const projectName = path.basename(projectDir);
  const ctx        = inp?.exceeds_200k_tokens ? 1_000_000 : DEFAULT_CTX;

  const tx        = readTranscript(inp?.transcript_path);
  const totalIn   = tx.rawIn + tx.cacheWrite + tx.cacheRead;
  const cacheRate = totalIn > 0 ? tx.cacheRead / totalIn : 0;
  const effIn     = (price && totalIn > 0)
    ? price.input * (tx.rawIn + tx.cacheWrite * 1.25 + tx.cacheRead * 0.1) / totalIn
    : null;
  const git       = getGitInfo(cwd);

  const grpSep = `  ${C.dim}│${C.reset}  `;
  const subSep = ` ${C.dim}·${C.reset} `;

  // Group 1: project · model ~$avg/M (effort) · $in/$out/M
  const g1bits = [`${C.bold}${C.magenta}${projectName}${C.reset}`];
  const avgPrice = price ? (price.input + price.output) / 2 : null;
  const avgPriceStr = avgPrice != null
    ? ` ${C.dim}~$${Number.isInteger(avgPrice) ? avgPrice : avgPrice.toFixed(2)}/M${C.reset}`
    : '';
  const modelStr = `${C.cyan}${modelName}${C.reset}`
    + avgPriceStr
    + (effort ? ` ${EFFORT_COLOR[effort] || C.dim}(${effort})${C.reset}` : '');
  g1bits.push(modelStr);
  if (price) g1bits.push(`${C.dim}${fmtPrice(price)}${C.reset}`);
  const g1 = g1bits.join(subSep);

  // Group 2: context bar
  const g2 = `${progressBar(tx.ctxUsed, ctx)} ${C.dim}${fmtNum(tx.ctxUsed)}/${fmtNum(ctx)}${C.reset}`;

  // Group 3: cost · duration · +/- · cache · ef $X/M
  const cacheColor = cacheRate >= 0.7 ? C.green : cacheRate >= 0.3 ? C.yellow : C.dim;
  const totalBilled = tx.rawIn + tx.cacheWrite + tx.cacheRead + tx.outputTotal;
  const g3parts = [
    `${C.yellow}${fmtCost(cost)}${C.reset}`,
    `${C.dim}tot ${fmtNum(totalBilled)}${C.reset}`,
    `${C.dim}${fmtDuration(durationMs)}${C.reset}`,
    `${C.green}+${linesAdd}${C.reset} ${C.red}-${linesRem}${C.reset}`,
    `${cacheColor}cache ${Math.round(cacheRate * 100)}%${C.reset}`,
  ];
  if (effIn != null) {
    const ratio = price ? effIn / price.input : 1;
    const effColor =
      ratio <= 0.30 ? C.dim     :  // barato — cinza (estado padrão)
      ratio <= 0.60 ? C.cyan    :  // ok
      ratio <= 0.85 ? C.yellow  :  // ficando caro
                      C.red;       // perto do preço de tabela
    g3parts.push(`${effColor}ef $${effIn.toFixed(2)}/M${C.reset}`);
  }
  const g3 = g3parts.join(subSep);

  // Group 4: branch · dirty · ahead/behind
  let g4 = null;
  if (git?.branch) {
    const bits = [`${C.green}⎇ ${git.branch}${C.reset}`];
    if (git.dirty > 0)  bits.push(`${C.yellow}★${git.dirty}${C.reset}`);
    if (git.ahead > 0)  bits.push(`${C.cyan}↑${git.ahead}${C.reset}`);
    if (git.behind > 0) bits.push(`${C.red}↓${git.behind}${C.reset}`);
    g4 = bits.join(' ');
  }

  const out = [g1, g2, g3, g4].filter(Boolean).join(grpSep);
  process.stdout.write(out);
}

main().catch(() => process.exit(0));
