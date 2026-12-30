import { CameraOutlined, CheckCircleOutlined, MoreOutlined, UploadOutlined, DownloadOutlined, WarningOutlined, EyeOutlined, ReloadOutlined, FilterOutlined, EditOutlined, DollarCircleOutlined } from '@ant-design/icons';
import { Button, Card, Col, DatePicker, Divider, Input, message, Modal, Popover, Row, Space, Statistic, Table, Tag, Typography, Upload, Radio, Select, InputNumber, Checkbox, Alert, AutoComplete } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useState, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import api from '../services/api';
import useAuthStore from '../store/useAuthStore';

const { Title, Text } = Typography;

interface Order {
  _id: string;
  orderId: string;
  gameType: string;
  playType?: string;
  drawId?: any;
  drawDate?: string;
  drawCode?: string;
  draw?: any;
  period?: string;
  provinceName?: string;
  items?: Array<{
    id?: string;
    numbers: string[];
    cost: number;
    baseCost?: number;
  }>;
  numbers?: string[];
  totalCost: number;
  status: string;
  createdAt: string;
  user: { _id: string; name: string; phone: string };
  ticketImageUrl?: string;
  isWinner?: boolean;
  prizeAmount?: number;
  winningNumbers?: string[];
  adminNote?: string;
}


const calculateCostPerNum = (record: any): number | undefined => {
  let baseCost: number | undefined;

  if (record.items && record.items.length > 0) {
    const item0 = record.items[0];
    if (item0.baseCost !== undefined && item0.baseCost > 0) baseCost = item0.baseCost;
    else if (item0.multiplier !== undefined && item0.multiplier > 0) baseCost = item0.multiplier;
    else if (item0.unitAmount !== undefined && item0.unitAmount > 0) baseCost = item0.unitAmount;
  }

  if (baseCost === undefined || baseCost <= 0) {
    let count = 0;
    if (record.items && record.items.length > 0) {
      record.items.forEach((item: any) => count += (item.numbers ? item.numbers.length : 0));
    } else if (record.numbers) {
      count = record.numbers.length;
    }

    if (count > 0 && record.totalCost > 0) {
      const pType = (record.playType || '').toLowerCase();
      const gType = (record.gameType || '').toLowerCase();

      if (pType.includes('1k')) {
        baseCost = Math.round(record.totalCost / count);
      } else if (pType.includes('lô 2 số') || pType.includes('lo 2 so')) {
        const mult = gType === 'mb' ? 27 : 18;
        baseCost = Math.round(record.totalCost / count / mult);
      } else if (pType.includes('lô giải 6') || pType.includes('lo giai 6')) {
        baseCost = Math.round(record.totalCost / count / 3);
      } else if (pType.includes('lô giải 4') || pType.includes('lo giai 4')) {
        baseCost = Math.round(record.totalCost / count / 7);
      } else if (pType.includes('lô giải 3') || pType.includes('lo giai 3') || pType.includes('lô giải 5') || pType.includes('lo giai 5')) {
        baseCost = Math.round(record.totalCost / count / 6);
      } else if (pType.includes('lô 3 số') || pType.includes('lo 3 so')) {
        const mult = gType === 'mb' ? 23 : 17;
        baseCost = Math.round(record.totalCost / count / mult);
      } else if (pType.includes('lô 4 số') || pType.includes('lo 4 so')) {
        const mult = gType === 'mb' ? 20 : 16;
        baseCost = Math.round(record.totalCost / count / mult);
      } else if (pType.includes('bao 2 số') || pType.includes('bao lô tô 2 số')) {
        baseCost = Math.round(record.totalCost / count / 13.5);
      } else if (pType.includes('lô tô 5 số')) {
        baseCost = Math.round(record.totalCost / count / 27);
      } else if (pType.includes('lô tô 2 số') || pType.includes('lô tô 3 số') || pType.includes('lô tô 4 số') || gType.includes('loto')) {
        baseCost = Math.round(record.totalCost / count / 4);
      } else {
        baseCost = Math.round(record.totalCost / count);
      }
    }
  }

  return baseCost;
};

const getOrderProvinceName = (record: Order): string => {
  const gameNames: Record<string, string> = {
    loto_235: 'LÔ TÔ 2,3,5',
    loto_cap: 'LÔ TÔ CẶP',
    bao_loto_2: 'BAO LÔ TÔ 2 SỐ',
    dientoan_636: 'ĐIỆN TOÁN 6X36',
    bao_636: 'BAO 6X36',
    dientoan_123: 'ĐIỆN TOÁN 1*2*3',
    dientoan123: 'ĐIỆN TOÁN 1*2*3',
    truot_loto: 'TRƯỢT LÔ TÔ',
    than_tai_4: 'THẦN TÀI 4',
    power_655: 'POWER 6/55',
    mega_645: 'MEGA 6/45',
    max_3d: 'MAX 3D',
    max_4d: 'MAX 4D',
    keno: 'KENO',
    bao_keno: 'BAO KENO',
    clln_keno: 'KENO CL/LN',
    bingo18: 'BINGO18',
    lotto_535: 'LOTTO 5/35',
    lotto_570: 'LOTTO 5/70',
  };
  return record.provinceName || gameNames[record.gameType] || (record.gameType ? record.gameType.toUpperCase() : '-');
};

const matchesOrderGameTypeFilter = (order: any, filterVal: string): boolean => {
  if (!filterVal || filterVal === 'all') return true;
  const g = (order?.gameType || '').toLowerCase();
  const prov = (order?.provinceName || '').toLowerCase();

  const f = filterVal.toLowerCase();
  if (f === 'power_655') return g === 'power_655' || g === 'power';
  if (f === 'mega_645') return g === 'mega_645' || g === 'mega';
  if (f === 'max_3d') return ['max_3d', 'max_3d_pro', 'max_3d_plus', 'max3d'].includes(g);
  if (f === 'max_4d') return g === 'max_4d' || g === 'max4d';
  if (f === 'bingo18') return g === 'bingo18' || g === 'bingo_18';
  if (f === 'than_tai_4') return g === 'than_tai_4' || g === 'than_tai';
  if (f === 'dientoan_123') return ['dientoan_123', 'dientoan123', 'dt123'].includes(g);
  if (f === 'mb') return g === 'mb' || g === 'xsmb' || g === 'kienthiet_mb' || /miền bắc|hà nội|mb/i.test(prov);
  if (f === 'mt') return g === 'mt' || g === 'xsmt' || g === 'kienthiet_mt';
  if (f === 'mn') return g === 'mn' || g === 'xsmn' || g === 'kienthiet_mn';
  return g === f;
};

const getOrderResult = (record: Order): 'win' | 'lose' | 'pending' | 'cancelled' => {
  if (record.status === 'cancelled') return 'cancelled';
  if (!record.winningNumbers || record.winningNumbers.length === 0) {
    if (record.status === 'completed') {
      if (record.isWinner || (record.prizeAmount && record.prizeAmount > 0)) return 'win';
      return 'lose';
    }
    return 'pending';
  }
  if (record.isWinner || (record.prizeAmount && record.prizeAmount > 0)) {
    return 'win';
  }
  return 'lose';
};

const getOrderDrawInfo = (record: any, drawMap?: Record<string, any>) => {
  if (!record) return { displayCode: null, displayDate: null };

  let code: string | null = null;
  let date: string | null = null;

  // 1. Direct drawCode / period
  if (record.drawCode) {
    code = String(record.drawCode);
  } else if (record.period) {
    code = String(record.period);
  }

  // 2. Populated or embedded draw object
  if (typeof record.draw === 'object' && record.draw !== null) {
    if (!code && record.draw.drawCode) code = String(record.draw.drawCode);
    if (!code && record.draw.period) code = String(record.draw.period);
    if (!code && record.draw.code) code = String(record.draw.code);
    if (!date) date = record.draw.drawDate || record.draw.drawTime || record.draw.closeTime || record.draw.openTime;
  } else if (typeof record.draw === 'string' && record.draw) {
    if (record.draw.startsWith('#') || (!/^[0-9a-fA-F]{24}$/.test(record.draw) && !record.draw.includes('/') && !record.draw.includes('-'))) {
      if (!code) code = record.draw;
    }
  }

  // 3. Populated or string drawId
  if (typeof record.drawId === 'object' && record.drawId !== null) {
    if (!code && record.drawId.drawCode) code = String(record.drawId.drawCode);
    if (!code && record.drawId.period) code = String(record.drawId.period);
    if (!code && record.drawId.code) code = String(record.drawId.code);
    if (!date) date = record.drawId.drawDate || record.drawId.drawTime || record.drawId.closeTime || record.drawId.openTime;
  } else if (typeof record.drawId === 'string' && record.drawId) {
    const dId = record.drawId.trim();
    if (dId.startsWith('#')) {
      if (!code) code = dId;
    } else if (/^[0-9a-fA-F]{24}$/.test(dId)) {
      if (drawMap && drawMap[dId]) {
        const found = drawMap[dId];
        if (!code && found.drawCode) code = String(found.drawCode);
        if (!date) date = found.drawDate || found.drawTime || found.closeTime || found.openTime;
      }
    } else if (dId.includes('/') || (dId.includes('-') && dId.length >= 8)) {
      if (!date) date = dId;
    } else {
      if (!code) code = dId;
    }
  }

  // 4. Fallback date from record.drawDate
  if (!date && record.drawDate) {
    date = record.drawDate;
  }

  // Format code
  let displayCode: string | null = null;
  if (code) {
    const trimmed = code.trim();
    displayCode = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  }

  // Format date
  let displayDate: string | null = null;
  if (date) {
    let rawDate = String(date).trim();
    if (rawDate.length === 10 && rawDate.includes('/')) {
      displayDate = rawDate;
    } else if (dayjs(rawDate).isValid()) {
      const parsed = dayjs(rawDate);
      if (parsed.hour() !== 0 || parsed.minute() !== 0) {
        displayDate = parsed.format('HH:mm:ss DD/MM/YYYY');
      } else {
        displayDate = parsed.format('DD/MM/YYYY');
      }
    } else {
      displayDate = rawDate;
    }

    if (displayDate && displayDate.length === 10 && displayDate.includes('/')) {
      const gType = (record.gameType || '').toLowerCase();
      if (gType === 'xsmn' || gType === 'mn') displayDate = `16:15:00 ${displayDate}`;
      else if (gType === 'xsmt' || gType === 'mt') displayDate = `17:15:00 ${displayDate}`;
      else if (gType === 'xsmb' || gType === 'mb') displayDate = `18:15:00 ${displayDate}`;
    }
  }

  return { displayCode, displayDate };
};

const getOrderWinningNumbers = (order: any, drawMap?: Record<string, any>): string[] => {
  if (!order) return [];
  if (Array.isArray(order.winningNumbers) && order.winningNumbers.length > 0) {
    return order.winningNumbers.map(String);
  }
  if (order.draw && Array.isArray(order.draw.winningNumbers) && order.draw.winningNumbers.length > 0) {
    return order.draw.winningNumbers.map(String);
  }
  if (drawMap) {
    const keysToCheck = [
      order.drawId,
      order.drawCode,
      typeof order.drawId === 'string' ? order.drawId.replace(/^#/, '') : null,
      typeof order.drawCode === 'string' ? order.drawCode.replace(/^#/, '') : null,
    ].filter(Boolean);
    for (const k of keysToCheck) {
      if (drawMap[k]?.winningNumbers && Array.isArray(drawMap[k].winningNumbers)) {
        return drawMap[k].winningNumbers.map(String);
      }
    }
  }
  return [];
};

const getOrderWinningSpecialNumber = (order: any, wNumbers: string[], drawMap?: Record<string, any>): string | null => {
  if (!order) return null;
  if (order.draw && Array.isArray(order.draw.specialNumbers) && order.draw.specialNumbers.length > 0) {
    return String(order.draw.specialNumbers[0]).trim().padStart(2, '0');
  }
  if (drawMap) {
    const keysToCheck = [
      order.drawId,
      order.drawCode,
      typeof order.drawId === 'string' ? order.drawId.replace(/^#/, '') : null,
      typeof order.drawCode === 'string' ? order.drawCode.replace(/^#/, '') : null,
    ].filter(Boolean);
    for (const k of keysToCheck) {
      const dSp = drawMap[k]?.specialNumbers;
      if (Array.isArray(dSp) && dSp.length > 0) {
        return String(dSp[0]).trim().padStart(2, '0');
      }
    }
  }
  const gType = (order.gameType || '').toLowerCase();
  if ((gType === 'lotto_535' || gType === 'lotto_570') && wNumbers.length >= 6) {
    return String(wNumbers[5]).trim().padStart(2, '0');
  }
  if ((gType.includes('power') || gType.includes('655')) && wNumbers.length >= 7) {
    return String(wNumbers[6]).trim().padStart(2, '0');
  }
  return null;
};

const isSpecialNumberMatchCMS = (sNum: string, winningSpecial: string | null): boolean => {
  if (!sNum || !winningSpecial) return false;
  return String(sNum).trim().padStart(2, '0') === winningSpecial;
};

const extractLodePrizePoolsCMS = (wNumbers: string[], gameType?: string) => {
  const w = wNumbers.map(x => String(x || '').trim());
  const gType = (gameType || '').toLowerCase();
  const isMB = w.length >= 27 || gType === 'mb' || gType === 'xsmb' || gType.includes('mb');

  let g3Pool: string[] = [];
  let g4Pool: string[] = [];
  let g5Pool: string[] = [];
  let g6Pool: string[] = [];
  let g7Pool: string[] = [];
  let g8Pool: string[] = [];

  if (isMB) {
    if (w.length >= 27) {
      g3Pool = [w[4], w[5], w[6], w[7], w[8], w[9]];
      g4Pool = [w[10], w[11], w[12], w[13]];
      g5Pool = [w[14], w[15], w[16], w[17], w[18], w[19]];
      g6Pool = [w[20], w[21], w[22]];
      g7Pool = [w[23], w[24], w[25], w[26]];
    } else if (w.length >= 9) {
      g3Pool = [w[3]];
      g4Pool = [w[4]];
      g5Pool = [w[5]];
      g6Pool = [w[6]];
      g7Pool = [w[7]];
    }
  } else {
    if (w.length >= 18) {
      g3Pool = [w[3], w[4]];
      g4Pool = [w[5], w[6], w[7], w[8], w[9], w[10], w[11]];
      g5Pool = [w[12]];
      g6Pool = [w[13], w[14], w[15]];
      g7Pool = [w[16]];
      g8Pool = [w[17]];
    } else if (w.length >= 9) {
      g3Pool = [w[3]];
      g4Pool = [w[4]];
      g5Pool = [w[5]];
      g6Pool = [w[6]];
      g7Pool = [w[7]];
      g8Pool = [w[8]];
    }
  }

  return { w, isMB, g3Pool, g4Pool, g5Pool, g6Pool, g7Pool, g8Pool };
};

const isPermutationCMS = (a: string, b: string): boolean => {
  if (!a || !b || a.length !== b.length) return false;
  return a.split('').sort().join('') === b.split('').sort().join('');
};

const isDt123CMS = (gameType?: string, playType?: string): boolean => {
  const g = (gameType || '').toLowerCase();
  const p = (playType || '').toLowerCase();
  return (
    g === 'dientoan_123' ||
    g === 'dt123' ||
    g === 'dientoan123' ||
    p.includes('1-2-3') ||
    p.includes('1*2*3') ||
    p.includes('123')
  );
};

const isThanTai4CMS = (gameType?: string, playType?: string): boolean => {
  if (isDt123CMS(gameType, playType)) return false;
  const g = (gameType || '').toLowerCase();
  const p = (playType || '').toLowerCase();
  return g === 'than_tai_4' || g === 'than_tai' || p.includes('thần tài') || p.includes('than tai');
};

const parseDt123GroupsCMS = (arr: any[]): [string, string, string] | null => {
  const clean = (arr || []).map(x => String(x ?? '').trim()).filter(x => x !== '');
  if (clean.length === 0) return null;
  if (clean.length === 3 && clean[0].length <= 1 && clean[1].length <= 2 && clean[2].length <= 3) {
    return [clean[0].slice(-1), clean[1].padStart(2, '0'), clean[2].padStart(3, '0')];
  }
  const joined = clean.join('').replace(/\D/g, '');
  if (joined.length === 6) {
    return [joined[0], joined.slice(1, 3), joined.slice(3, 6)];
  }
  if (clean.length >= 3) {
    return [clean[0].slice(-1), clean[1].padStart(2, '0').slice(-2), clean[2].padStart(3, '0').slice(-3)];
  }
  return null;
};

const getDt123HitFlagsCMS = (nums: any[], wNumbers: string[]): boolean[] | null => {
  const winGroups = parseDt123GroupsCMS(wNumbers);
  const ticketGroups = parseDt123GroupsCMS(nums);
  if (!winGroups || !ticketGroups) return null;

  const [tB1, tB2, tB3] = ticketGroups;
  const [wB1, wB2, wB3] = winGroups;

  // Bộ 1 (1 số đầu): đúng chính xác 1 chữ số (x2)
  const hit1 = tB1 === wB1;

  // Bộ 2 (2 số giữa): đúng 2 số đúng thứ tự (x40) | đúng 1 số bên phải (x1)
  let hit2: [boolean, boolean] = [false, false];
  if (tB2 === wB2) hit2 = [true, true];
  else if (tB2[1] === wB2[1]) hit2 = [false, true];

  // Bộ 3 (3 số cuối): đúng 3 số đúng thứ tự (x400) | không đúng thứ tự (x100) | đúng 2 số cuối (x10) | đúng 1 số bên phải (x1)
  let hit3: [boolean, boolean, boolean] = [false, false, false];
  if (tB3 === wB3) hit3 = [true, true, true];
  else if (isPermutationCMS(tB3, wB3)) hit3 = [true, true, true];
  else if (tB3.slice(1) === wB3.slice(1)) hit3 = [false, true, true];
  else if (tB3[2] === wB3[2]) hit3 = [false, false, true];

  const cleanNums = (nums || []).map(x => String(x ?? '').trim()).filter(x => x !== '');
  if (cleanNums.length === 6) {
    return [hit1, hit2[0], hit2[1], hit3[0], hit3[1], hit3[2]];
  }
  if (cleanNums.length === 3) {
    return [hit1, hit2[0] || hit2[1], hit3[0] || hit3[1] || hit3[2]];
  }
  if (cleanNums.length === 1) {
    return [hit1 || hit2[0] || hit2[1] || hit3[0] || hit3[1] || hit3[2]];
  }
  return null;
};

const getThanTai4HitFlagsCMS = (nums: any[], wNumbers: string[]): boolean[] | null => {
  const cleanWin = (wNumbers || []).map(x => String(x ?? '').trim()).filter(x => x !== '');
  const cleanNums = (nums || []).map(x => String(x ?? '').trim()).filter(x => x !== '');
  const joinedWin = cleanWin.join('').replace(/\D/g, '');
  const winStr = joinedWin.length === 4
    ? joinedWin
    : (cleanWin.length === 1 && joinedWin.length > 0 && joinedWin.length < 4 ? joinedWin.padStart(4, '0') : joinedWin);
  const ticketStr = cleanNums.join('').replace(/\D/g, '');
  if (winStr.length !== 4 || ticketStr.length !== 4) return null;

  const [A, B, C, D] = ticketStr;
  const [W, X, Y, Z] = winStr;
  const first3Ticket = ticketStr.slice(0, 3);
  const first3Win = winStr.slice(0, 3);
  const last3Ticket = ticketStr.slice(1, 4);
  const last3Win = winStr.slice(1, 4);

  let flags: [boolean, boolean, boolean, boolean] = [false, false, false, false];
  if (ticketStr === winStr || isPermutationCMS(ticketStr, winStr)) {
    flags = [true, true, true, true];
  } else if (last3Ticket === last3Win) {
    flags = [false, true, true, true];
  } else if (first3Ticket === first3Win) {
    flags = [true, true, true, false];
  } else if (isPermutationCMS(last3Ticket, last3Win)) {
    flags = [false, true, true, true];
  } else if (isPermutationCMS(first3Ticket, first3Win)) {
    flags = [true, true, true, false];
  } else if (C === Y && D === Z) {
    flags = [false, false, true, true];
  } else if (A === W && B === X) {
    flags = [true, true, false, false];
  } else if (D === Z) {
    flags = [false, false, false, true];
  } else if (A === W) {
    flags = [true, false, false, false];
  }

  if (cleanNums.length === 4) {
    return flags;
  }
  if (cleanNums.length === 1) {
    return [flags.some(Boolean)];
  }
  return null;
};

const isDientoan636CMS = (gameType?: string, playType?: string): boolean => {
  const g = (gameType || '').toLowerCase();
  const p = (playType || '').toLowerCase();
  return g === 'dientoan_636' || g === 'bao_636' || g.includes('636') || p.includes('6x36') || p.includes('6/36');
};

const getDientoan636MatchInfoCMS = (nums: any[], wNumbers: string[], playType?: string) => {
  const main6Set = new Set((wNumbers || []).slice(0, 6).map(x => String(x ?? '').trim().padStart(2, '0')));
  const rawNums = (nums || [])
    .flatMap(x => String(x ?? '').trim().split(/[\s,;-]+/))
    .filter(Boolean)
    .map(x => x.padStart(2, '0'));
  const cleanNums = Array.from(new Set(rawNums));
  const matchCount = cleanNums.filter(x => main6Set.has(x)).length;
  const p = (playType || '').toLowerCase();
  const isBao4 = rawNums.length === 4 && cleanNums.length === 4 && !p.includes('cơ bản');
  const isBao5 = rawNums.length === 5 && cleanNums.length === 5 && !p.includes('cơ bản');
  // Cơ cấu 6x36:
  // - Cơ bản (6 số) & Bao 7..12: cần trùng >= 2 số (0 hoặc 1 số = THUA)
  // - Bao 5 (5 số + 1 số còn lại): cần >= 1 số đã chọn trùng (1+1 = 2 số)
  // - Bao 4 (4 số + 2 số còn lại): C(32,2) luôn chứa các cặp trúng >= 2 số
  const isWin = isBao4 ? true : isBao5 ? matchCount >= 1 : matchCount >= 2;
  return { main6Set, cleanNums, matchCount, isWin };
};

const parseBingo18DiceCMS = (wNumbers: string[]): number[] => {
  if (!Array.isArray(wNumbers) || wNumbers.length === 0) return [];
  if (wNumbers.length === 3) {
    const parsed = wNumbers.map(x => parseInt(String(x).trim(), 10)).filter(n => !isNaN(n) && n >= 1 && n <= 6);
    if (parsed.length === 3) return parsed;
  }
  const digits = wNumbers.join(' ').replace(/[^1-6]/g, '');
  if (digits.length >= 3) {
    return digits.slice(0, 3).split('').map(Number);
  }
  return wNumbers.map(x => parseInt(String(x).trim(), 10)).filter(n => !isNaN(n) && n >= 1 && n <= 6).slice(0, 3);
};

const isBingo18BetMatchCMS = (rawBet: string, wNumbers: string[], playType?: string): boolean => {
  const wDice = parseBingo18DiceCMS(wNumbers);
  if (wDice.length !== 3) return false;
  const wSum = wDice.reduce((a, b) => a + b, 0);
  const bet = String(rawBet || '').replace(/^dãy\s+[a-z]:\s*/i, '').trim();
  if (!bet) return false;
  const pType = (playType || '').toLowerCase();

  if (pType.includes('tổng') || pType.includes('tong')) {
    const betSum = parseInt(bet, 10);
    return !isNaN(betSum) && betSum === wSum;
  }

  if (
    pType.includes('tài') || pType.includes('tai') ||
    pType.includes('xỉu') || pType.includes('xiu') ||
    pType.includes('hoà') || pType.includes('hoa') || pType.includes('hòa')
  ) {
    const betLower = bet.toLowerCase();
    if (betLower === 'tài' || betLower === 'tai') return wSum >= 12 && wSum <= 18;
    if (betLower === 'xỉu' || betLower === 'xiu') return wSum >= 3 && wSum <= 9;
    if (betLower === 'hoà' || betLower === 'hoa' || betLower === 'hòa') return wSum === 10 || wSum === 11;
    return false;
  }

  const digits = bet.replace(/\D/g, '');
  if (digits.length === 1) {
    const d = parseInt(digits, 10);
    return wDice.filter(n => n === d).length >= 1;
  }
  if (digits.length === 2 && digits[0] === digits[1]) {
    const d = parseInt(digits[0], 10);
    return wDice.filter(n => n === d).length >= 2;
  }
  if (digits.length === 3 && digits[0] === digits[1] && digits[1] === digits[2]) {
    const d = parseInt(digits[0], 10);
    return wDice.filter(n => n === d).length === 3;
  }
  return false;
};

const isNumberMatchCMS = (
  n: string,
  gameType?: string,
  wNumbers?: string[],
  playType?: string,
  allNums?: any[],
  digitIndex?: number
): boolean => {
  if (!wNumbers || wNumbers.length === 0) return false;
  const cleanN = String(n || '').trim();
  if (!cleanN) return false;

  const gType = (gameType || '').toLowerCase();
  const pType = (playType || '').replace(/\s*\(.*?\)\s*/g, '').trim().toLowerCase();

  // 0. Lotto 5/35 & Lotto 5/70 (chỉ so 5 số chính, số thứ 6 là số ĐB)
  if (gType === 'lotto_535' || gType === 'lotto_570') {
    const main5 = wNumbers.slice(0, 5).map(w => String(w || '').trim().padStart(2, '0'));
    return main5.includes(cleanN.padStart(2, '0'));
  }

  // 0. Điện toán 6x36 (0 hoặc 1 số đối với Cơ bản / Bao >= 7 là KHÔNG trúng)
  if (isDientoan636CMS(gameType, playType)) {
    const { main6Set, isWin } = getDientoan636MatchInfoCMS(Array.isArray(allNums) ? allNums : [], wNumbers, playType);
    if (Array.isArray(allNums) && allNums.length > 0 && !isWin) {
      return false;
    }
    return main6Set.has(cleanN.padStart(2, '0'));
  }

  // 0. Điện toán 1-2-3 (so khớp theo vị trí 3 bộ số: 1 - 2 - 3)
  if (isDt123CMS(gameType, playType)) {
    if (Array.isArray(allNums) && typeof digitIndex === 'number') {
      const flags = getDt123HitFlagsCMS(allNums, wNumbers);
      if (flags && digitIndex >= 0 && digitIndex < flags.length) {
        return flags[digitIndex];
      }
    }
    return false;
  }

  // 0.5. Thần tài 4 (so khớp theo vị trí 4 chữ số)
  if (isThanTai4CMS(gameType, playType)) {
    if (Array.isArray(allNums) && typeof digitIndex === 'number') {
      const flags = getThanTai4HitFlagsCMS(allNums, wNumbers);
      if (flags && digitIndex >= 0 && digitIndex < flags.length) {
        return flags[digitIndex];
      }
    }
    return false;
  }

  // Nếu là bộ số xiên / trượt kết hợp bằng '&'
  if (cleanN.includes('&')) {
    const parts = cleanN.split('&').map(s => s.trim()).filter(Boolean);
    if (parts.length > 0) {
      const allLast2Set = new Set(wNumbers.map(w => String(w || '').trim().padStart(2, '0').slice(-2)));
      if (pType.includes('trượt') || pType.includes('truot')) {
        return parts.every(p => !allLast2Set.has(p.padStart(2, '0')));
      }
      return parts.every(p => allLast2Set.has(p.padStart(2, '0')));
    }
  }

  // 1. Nhóm Lô Đề / Xổ Số 3 Miền / Kiến Thiết / Lô tô điện toán
  const isLodeOrTailGame =
    ['loto_cap', 'loto_235', 'bao_loto_2', 'truot_loto', 'xoso_3mien', 'lode', 'mb', 'mt', 'mn', 'lode_3mien', 'xsmb', 'xsmt', 'xsmn'].includes(gType) ||
    gType.startsWith('kienthiet');

  if (isLodeOrTailGame) {
    const { w, isMB, g3Pool, g4Pool, g5Pool, g6Pool, g7Pool, g8Pool } = extractLodePrizePoolsCMS(wNumbers, gameType);
    const special = w[0] || '';
    const g1 = w[1] || '';
    const allLast2Set = new Set(w.map(x => x.padStart(2, '0').slice(-2)));
    const allFirst2Set = new Set(w.map(x => x.padStart(2, '0').slice(0, 2)));
    const pad2 = cleanN.padStart(2, '0');
    const pad3 = cleanN.padStart(3, '0');
    const pad4 = cleanN.padStart(4, '0');

    // Lô tô 2, 3, 5 (Miền Bắc) - khớp theo quy tắc riêng từng kiểu chơi
    if (gType === 'loto_235') {
      if (pType.includes('bao 2')) {
        return allLast2Set.has(pad2);
      }
      if (pType.includes('5 số') || pType.includes('5 so') || cleanN.length === 5) {
        const target5 = cleanN.padStart(5, '0').slice(-5);
        for (let i = 0; i <= 9 && i < w.length; i++) {
          if (w[i] && w[i].padStart(5, '0').slice(-5) === target5) return true;
        }
        const target4 = target5.slice(-4);
        for (let i = 10; i <= 19 && i < w.length; i++) {
          if (w[i] && w[i].padStart(4, '0').slice(-4) === target4) return true;
        }
        const target3 = target5.slice(-3);
        for (let i = 20; i <= 22 && i < w.length; i++) {
          if (w[i] && w[i].padStart(3, '0').slice(-3) === target3) return true;
        }
        const target2 = target5.slice(-2);
        for (let i = 23; i <= 26 && i < w.length; i++) {
          if (w[i] && w[i].padStart(2, '0').slice(-2) === target2) return true;
        }
        return false;
      }
      const d = (pType.includes('4 số') || pType.includes('4 so') || cleanN.length === 4) ? 4
        : (pType.includes('3 số') || pType.includes('3 so') || cleanN.length === 3) ? 3
        : 2;
      const target = cleanN.padStart(d, '0').slice(-d);
      const matchHeadOrTail = (s: string) => s.length >= 5 && (s.slice(-d) === target || s.slice(0, d) === target);
      return matchHeadOrTail(special) || matchHeadOrTail(g1);
    }

    // Lô trượt / Trượt lô tô
    if (gType === 'truot_loto' || pType.includes('trượt') || pType.includes('truot')) {
      return !allLast2Set.has(pad2);
    }

    // Lô 2 số đầu / Lô 2 số đầu 1k (Dò 2 số đầu tiên của mỗi giải)
    if (
      pType.includes('lô 2 số đầu') || pType.includes('lo 2 so dau') ||
      pType.includes('lô 2 đầu số') || pType.includes('lo 2 dau so') ||
      pType.includes('lô đầu số') || pType.includes('lo dau so')
    ) {
      return allFirst2Set.has(pad2);
    }

    // Xiên ĐB / Xiên G1 / Xiên 3 / Xiên 4
    if (pType.includes('xiên 3 càng giải 1') || pType.includes('xien 3 cang giai 1') || pType.includes('xiên 3 g1') || pType.includes('xien 3 g1') || pType.includes('xiên 3 giải 1') || pType.includes('xien 3 giai 1')) {
      return g1.padStart(3, '0').slice(-3).includes(cleanN);
    }
    if (pType.includes('xiên 3 càng đb') || pType.includes('xien 3 cang db') || pType.includes('xiên 3 đb') || pType.includes('xien 3 db')) {
      return special.padStart(3, '0').slice(-3).includes(cleanN);
    }
    if (pType.includes('xiên 4 càng giải 1') || pType.includes('xien 4 cang giai 1') || pType.includes('xiên 4 g1') || pType.includes('xien 4 g1') || pType.includes('xiên 4 giải 1') || pType.includes('xien 4 giai 1')) {
      return g1.padStart(4, '0').slice(-4).includes(cleanN);
    }
    if (pType.includes('xiên 4 càng đb') || pType.includes('xien 4 cang db') || pType.includes('xiên 4 đb') || pType.includes('xien 4 db')) {
      return special.padStart(4, '0').slice(-4).includes(cleanN);
    }
    if (pType.includes('xiên g1') || pType.includes('xien g1') || pType.includes('xiên giải 1') || pType.includes('xien giai 1') || pType.includes('xiên giải nhất')) {
      return g1.padStart(2, '0').slice(-2).includes(cleanN);
    }
    if (pType.includes('xiên đb') || pType.includes('xien db')) {
      return special.padStart(2, '0').slice(-2).includes(cleanN);
    }

    // Đảo 2 số / 3 càng đảo / 4 càng đảo
    if (pType.includes('4c đảo đầu g1') || pType.includes('4c dao dau g1') || pType.includes('4 càng đảo đầu g1') || pType.includes('4 càng đảo đầu giải 1')) {
      return isPermutationCMS(pad4.slice(-4), g1.padStart(4, '0').slice(0, 4));
    }
    if (pType.includes('4c đảo đầu đb') || pType.includes('4c dao dau db') || pType.includes('4 càng đảo đầu đb')) {
      return isPermutationCMS(pad4.slice(-4), special.padStart(4, '0').slice(0, 4));
    }
    if (pType.includes('4c đảo g1') || pType.includes('4c dao g1') || pType.includes('4 càng đảo g1') || pType.includes('4 càng đảo giải 1')) {
      return isPermutationCMS(pad4.slice(-4), g1.padStart(4, '0').slice(-4));
    }
    if (pType.includes('4c đảo đb') || pType.includes('4c dao db') || pType.includes('4 càng đảo đb')) {
      return isPermutationCMS(pad4.slice(-4), special.padStart(4, '0').slice(-4));
    }
    if (pType.includes('3c đảo đầu g1') || pType.includes('3c dao dau g1') || pType.includes('3 càng đảo đầu g1') || pType.includes('3 càng đảo đầu giải 1')) {
      return isPermutationCMS(pad3.slice(-3), g1.padStart(3, '0').slice(0, 3));
    }
    if (pType.includes('3c đảo đầu đb') || pType.includes('3c dao dau db') || pType.includes('3 càng đảo đầu đb')) {
      return isPermutationCMS(pad3.slice(-3), special.padStart(3, '0').slice(0, 3));
    }
    if (pType.includes('3c đảo g1') || pType.includes('3c dao g1') || pType.includes('3 càng đảo g1') || pType.includes('3 càng đảo giải 1')) {
      return isPermutationCMS(pad3.slice(-3), g1.padStart(3, '0').slice(-3));
    }
    if (pType.includes('3c đảo đb') || pType.includes('3c dao db') || pType.includes('3 càng đảo đb')) {
      return isPermutationCMS(pad3.slice(-3), special.padStart(3, '0').slice(-3));
    }
    if (pType.includes('đảo đầu g1') || pType.includes('dao dau g1') || pType.includes('đảo đầu giải 1')) {
      return isPermutationCMS(pad2.slice(-2), g1.padStart(2, '0').slice(0, 2));
    }
    if (pType.includes('đảo đầu đb') || pType.includes('dao dau db')) {
      return isPermutationCMS(pad2.slice(-2), special.padStart(2, '0').slice(0, 2));
    }
    if (pType.includes('đảo g1') || pType.includes('dao g1') || pType.includes('đảo giải 1')) {
      return isPermutationCMS(pad2.slice(-2), g1.padStart(2, '0').slice(-2));
    }
    if (pType.includes('đảo đb') || pType.includes('dao db')) {
      return isPermutationCMS(pad2.slice(-2), special.padStart(2, '0').slice(-2));
    }

    // Đề đầu / đuôi / GĐB / G1 / G7 / G8
    const specialPad2 = special.padStart(2, '0');
    const g1Pad2 = g1.padStart(2, '0');
    if (pType.includes('đề đầu đb') || pType.includes('de dau db') || pType.includes('đề đầu đặc biệt') || pType.includes('de dau dac biet')) {
      return pad2 === specialPad2.slice(0, 2);
    }
    if (pType.includes('đề đb') || pType.includes('de db') || pType.includes('đề đặc biệt') || pType.includes('de dac biet')) {
      return pad2 === specialPad2.slice(-2);
    }
    if (pType.includes('đề đầu g1') || pType.includes('de dau g1') || pType.includes('đề đầu giải 1') || pType.includes('de dau giai 1') || pType.includes('đề đầu giải nhất')) {
      return pad2 === g1Pad2.slice(0, 2);
    }
    if (pType.includes('đề g1') || pType.includes('de g1') || pType.includes('đề giải 1') || pType.includes('de giai 1') || pType.includes('đề giải nhất')) {
      return pad2 === g1Pad2.slice(-2);
    }
    if (pType.includes('đề giải 7') || pType.includes('de giai 7') || pType.includes('đề g7') || pType.includes('de g7')) {
      return g7Pool.some(x => x.padStart(2, '0').slice(-2) === pad2);
    }
    if (pType.includes('đề giải 8') || pType.includes('de giai 8') || pType.includes('đề g8') || pType.includes('de g8')) {
      const g8 = g8Pool[0] || w[w.length - 1] || '';
      return g8.padStart(2, '0').slice(-2) === pad2;
    }
    if (pType.includes('đề đầu đuôi') || pType.includes('de dau duoi')) {
      const g8 = g8Pool[0] || w[w.length - 1] || '';
      return pad2 === specialPad2.slice(-2) || (isMB ? g7Pool.some(x => x.padStart(2, '0').slice(-2) === pad2) : g8.padStart(2, '0').slice(-2) === pad2);
    }
    if (pType === 'đề đầu' || pType === 'de dau') {
      return cleanN === specialPad2.slice(-2, -1);
    }
    if (pType === 'đề đuôi' || pType === 'de duoi') {
      return cleanN === specialPad2.slice(-1);
    }

    // 3 Càng
    if (pType.includes('3 càng đầu đb') || pType.includes('3 cang dau db')) {
      return pad3 === special.padStart(3, '0').slice(0, 3);
    }
    if (pType.includes('3 càng đầu g1') || pType.includes('3 cang dau g1') || pType.includes('3 càng đầu giải 1') || pType.includes('3 cang dau giai 1') || pType.includes('3 càng đầu giải nhất')) {
      return pad3 === g1.padStart(3, '0').slice(0, 3);
    }
    if (pType.includes('3 càng giải 6') || pType.includes('3 cang giai 6') || pType.includes('3 càng g6') || pType.includes('3 cang g6')) {
      return g6Pool.some(x => x.padStart(3, '0').slice(-3) === pad3);
    }
    if (pType.includes('3 càng giải 7') || pType.includes('3 cang giai 7') || pType.includes('3 càng g7') || pType.includes('3 cang g7')) {
      return g7Pool.some(x => x.padStart(3, '0').slice(-3) === pad3);
    }
    if (pType.includes('3 càng đầu đuôi') || pType.includes('3 cang dau duoi')) {
      const other3 = isMB ? g6Pool.map(x => x.padStart(3, '0').slice(-3)) : [(g7Pool[0] || '').padStart(3, '0').slice(-3)];
      return pad3 === special.padStart(3, '0').slice(-3) || other3.includes(pad3);
    }
    if (pType.includes('3 càng g1') || pType.includes('3 cang g1') || pType.includes('3 càng giải 1') || pType.includes('3 cang giai 1') || pType.includes('3 càng giải nhất')) {
      return pad3 === g1.padStart(3, '0').slice(-3);
    }
    if (pType.includes('3 càng đb') || pType.includes('3 cang db') || pType === '3 càng' || pType === '3 cang') {
      return pad3 === special.padStart(3, '0').slice(-3);
    }

    // 4 Càng
    if (pType.includes('4 càng đầu đb') || pType.includes('4 cang dau db')) {
      return pad4 === special.padStart(4, '0').slice(0, 4);
    }
    if (pType.includes('4 càng đầu g1') || pType.includes('4 cang dau g1') || pType.includes('4 càng đầu giải 1') || pType.includes('4 cang dau giai 1') || pType.includes('4 càng đầu giải nhất')) {
      return pad4 === g1.padStart(4, '0').slice(0, 4);
    }
    if (pType.includes('4 càng g1') || pType.includes('4 cang g1') || pType.includes('4 càng giải 1') || pType.includes('4 cang giai 1') || pType.includes('4 càng giải nhất')) {
      return pad4 === g1.padStart(4, '0').slice(-4);
    }
    if (pType.includes('4 càng đb') || pType.includes('4 cang db') || pType === '4 càng' || pType === '4 cang') {
      return pad4 === special.padStart(4, '0').slice(-4);
    }

    // Lô Giải 3, 4, 5, 6
    if (pType.includes('lô giải 3') || pType.includes('lo giai 3')) {
      return g3Pool.some(x => x.padStart(2, '0').slice(-2) === pad2);
    }
    if (pType.includes('lô giải 4') || pType.includes('lo giai 4')) {
      return g4Pool.some(x => x.padStart(2, '0').slice(-2) === pad2);
    }
    if (pType.includes('lô giải 5') || pType.includes('lo giai 5')) {
      return g5Pool.some(x => x.padStart(2, '0').slice(-2) === pad2);
    }
    if (pType.includes('lô giải 6') || pType.includes('lo giai 6')) {
      return g6Pool.some(x => x.padStart(2, '0').slice(-2) === pad2);
    }

    // Lô 3 số / Lô 4 số / Lô 2 số (mặc định 2 số cuối)
    if (pType.includes('lô 3 số') || pType.includes('lo 3 so') || cleanN.length === 3) {
      return w.some(x => x.length >= 3 && x.slice(-3) === pad3);
    }
    if (pType.includes('lô 4 số') || pType.includes('lo 4 so') || cleanN.length === 4) {
      return w.some(x => x.length >= 4 && x.slice(-4) === pad4);
    }
    if (cleanN.length <= 2) {
      return allLast2Set.has(pad2);
    }
    return w.some(x => x.endsWith(cleanN));
  }

  // 1.5. Điện toán 6x36 / Bao 6x36 (so khớp với 6 số chính của kỳ quay)
  if (gType.includes('636')) {
    const main6 = new Set(wNumbers.slice(0, 6).map(w => String(w).trim().padStart(2, '0')));
    return main6.has(cleanN.padStart(2, '0'));
  }

  // 2. Bingo 18 (kiểm tra trước so khớp chung để tránh trùng số tổng với mặt xúc xắc)
  if (gType === 'bingo18' || gType === 'bingo_18' || gType.includes('bingo')) {
    return isBingo18BetMatchCMS(cleanN, wNumbers, playType);
  }

  // 2.5 Keno (hỗ trợ cả Chẵn Lẻ / Lớn Nhỏ dạng chữ và số 01-80)
  if (gType.includes('keno')) {
    const isKenoClLnLabel = (label: string): boolean => {
      const l = label.trim().toLowerCase();
      return (
        l === 'lớn' || l === 'lon' ||
        l === 'nhỏ' || l === 'nho' ||
        l === 'hòa ln' || l === 'hoà ln' || l === 'hoa ln' ||
        l === 'lớn 11-12' || l === 'lon 11-12' ||
        l === 'nhỏ 11-12' || l === 'nho 11-12' ||
        l === 'chẵn' || l === 'chan' ||
        l === 'lẻ' || l === 'le' ||
        l === 'hòa cl' || l === 'hoà cl' || l === 'hoa cl' ||
        l === 'chẵn 11-12' || l === 'chan 11-12' ||
        l === 'lẻ 11-12' || l === 'le 11-12'
      );
    };
    const matchKenoClLn = (label: string): boolean => {
      const l = label.trim().toLowerCase();
      const nums = wNumbers.map(w => parseInt(String(w || '').trim(), 10)).filter(x => !isNaN(x));
      if (nums.length === 0) return false;
      const lonCount = nums.filter(x => x >= 41 && x <= 80).length;
      const nhoCount = nums.filter(x => x >= 1 && x <= 40).length;
      const chanCount = nums.filter(x => x % 2 === 0).length;
      const leCount = nums.filter(x => x % 2 !== 0).length;
      if (l === 'lớn' || l === 'lon') return lonCount >= 13;
      if (l === 'nhỏ' || l === 'nho') return nhoCount >= 13;
      if (l === 'hòa ln' || l === 'hoà ln' || l === 'hoa ln') return lonCount === 10 && nhoCount === 10;
      if (l === 'lớn 11-12' || l === 'lon 11-12') return lonCount === 11 || lonCount === 12;
      if (l === 'nhỏ 11-12' || l === 'nho 11-12') return nhoCount === 11 || nhoCount === 12;
      if (l === 'chẵn' || l === 'chan') return chanCount >= 13;
      if (l === 'lẻ' || l === 'le') return leCount >= 13;
      if (l === 'hòa cl' || l === 'hoà cl' || l === 'hoa cl') return chanCount === 10 && leCount === 10;
      if (l === 'chẵn 11-12' || l === 'chan 11-12') return chanCount === 11 || chanCount === 12;
      if (l === 'lẻ 11-12' || l === 'le 11-12') return leCount === 11 || leCount === 12;
      return false;
    };

    if (Array.isArray(allNums) && allNums.length > 0 && isKenoClLnLabel(allNums.join(' '))) {
      return matchKenoClLn(allNums.join(' '));
    }
    if (isKenoClLnLabel(cleanN)) {
      return matchKenoClLn(cleanN);
    }
    const pad2 = cleanN.padStart(2, '0');
    return wNumbers.some(w => String(w).trim().padStart(2, '0') === pad2);
  }

  // 3. Khớp hoàn toàn (Keno, Vietlott, Max 3D/4D, v.v.)
  if (wNumbers.includes(cleanN)) return true;
  const pad2 = cleanN.padStart(2, '0');
  if (wNumbers.some(w => String(w).trim().padStart(2, '0') === pad2)) return true;

  return false;
};

const checkItemIsWinningCMS = (item: any, order: any, wNumbers: string[]): boolean => {
  if (!order) return false;
  if (item?.isWinner === true || (item?.prize != null && Number(item.prize) > 0)) {
    return true;
  }

  const isOrderWon = order.isWinner === true || (order.prizeAmount != null && Number(order.prizeAmount) > 0);
  if (!isOrderWon) {
    return false;
  }

  if (!order.items || order.items.length <= 1) {
    return true;
  }

  const gType = (order.gameType || '').toLowerCase();
  const pType = (item?.playType || order.playType || '').toLowerCase();
  const rawNums: string[] = item?.numbers || [];

  const flatNums = rawNums
    .flatMap((s: any) => String(s).split(/[&,;\s-]+/))
    .map((s: string) => s.trim())
    .filter(Boolean);

  if (flatNums.length === 0) return false;
  if (!wNumbers || wNumbers.length === 0) return false;

  // --- LOTTO 5/35 & 5/70 ---
  if (gType === 'lotto_535' || gType === 'lotto_570') {
    const main5Set = new Set(wNumbers.slice(0, 5).map(n => String(n).trim().padStart(2, '0')));
    const uniqueMain = Array.from(new Set(flatNums.map(n => n.padStart(2, '0'))));
    const matchCount = uniqueMain.filter(n => main5Set.has(n)).length;
    const winSp = getOrderWinningSpecialNumber(order, wNumbers);
    const itemSp: string[] = Array.isArray(item?.specialNumbers)
      ? Array.from(new Set(item.specialNumbers.map((s: any) => String(s).trim().padStart(2, '0')).filter(Boolean)))
      : [];
    const hasSp = itemSp.some(s => isSpecialNumberMatchCMS(s, winSp));
    const mainLen = uniqueMain.length;
    if (mainLen === 5 && itemSp.length >= 2) {
      // Bao số ĐB: chỉ trúng 5+1, 5+0, 4+1, 4+0, 1-3+1, 0+1
      return matchCount >= 4 || hasSp;
    }
    if (mainLen === 4) {
      // Bao 4: chỉ trúng 4+1 ĐB hoặc 1-3+1 ĐB
      return hasSp && matchCount >= 1;
    }
    if (mainLen === 6 || mainLen === 7) {
      // Bao 6, Bao 7: chỉ trúng 5+1 ĐB, 5+0 ĐB, 4+1 ĐB, 1-3+1 ĐB
      return matchCount === 5 || (hasSp && matchCount >= 1);
    }
    if (mainLen >= 8) {
      // Bao 8 -> Bao 15: trúng 5+1, 5+0, 4+1, 1-3+1, 0+1 ĐB
      return matchCount === 5 || hasSp;
    }
    if (gType === 'lotto_570') {
      return matchCount >= 1 || hasSp;
    }
    // Cơ bản 5/35 (5 chính + 1 ĐB)
    return matchCount >= 3 || hasSp;
  }

  // --- ĐIỆN TOÁN 6X36 ---
  if (isDientoan636CMS(order.gameType, item?.playType || order.playType)) {
    return getDientoan636MatchInfoCMS(rawNums, wNumbers, item?.playType || order.playType).isWin;
  }

  // --- ĐIỆN TOÁN 1-2-3 ---
  if (isDt123CMS(order.gameType, item?.playType || order.playType)) {
    const flags = getDt123HitFlagsCMS(rawNums, wNumbers);
    return Boolean(flags && flags.some(Boolean));
  }

  // --- THẦN TÀI 4 ---
  if (isThanTai4CMS(order.gameType, item?.playType || order.playType)) {
    const flags = getThanTai4HitFlagsCMS(rawNums, wNumbers);
    return Boolean(flags && flags.some(Boolean));
  }

  // --- LOTO CẶP ---
  if (gType === 'loto_cap') {
    const w2Set = new Set(wNumbers.map(n => String(n).trim().padStart(2, '0').slice(-2)));
    const matchedCount = flatNums.filter(n => w2Set.has(n.padStart(2, '0'))).length;
    let reqCount = 2;
    if (pType.includes('4')) reqCount = 4;
    else if (pType.includes('3')) reqCount = 3;
    else reqCount = 2;
    return matchedCount >= reqCount;
  }

  // --- TRƯỢT LÔ TÔ ---
  if (gType === 'truot_loto') {
    const w2Set = new Set(wNumbers.map(n => String(n).trim().padStart(2, '0').slice(-2)));
    let reqCount = 4;
    if (pType.includes('10')) reqCount = 10;
    else if (pType.includes('8')) reqCount = 8;
    else reqCount = 4;
    return flatNums.length >= reqCount && flatNums.every(n => !w2Set.has(n.padStart(2, '0')));
  }

  // --- LOTO 235 & BAO LOTO 2 ---
  if (gType === 'loto_235') {
    const effectivePlayType = item?.playType || order.playType || '';
    return flatNums.some(n => isNumberMatchCMS(n, order.gameType, wNumbers, effectivePlayType));
  }
  if (gType === 'bao_loto_2') {
    const w2Set = new Set(wNumbers.map(n => String(n).trim().padStart(2, '0').slice(-2)));
    return flatNums.some(n => w2Set.has(n.slice(-2)));
  }

  // --- LÔ ĐỀ / XỔ SỐ 3 MIỀN ---
  if (['xoso_3mien', 'lode', 'mb', 'mt', 'mn', 'lode_3mien', 'xsmb', 'xsmt', 'xsmn'].includes(gType) || gType.startsWith('kienthiet')) {
    const effectivePlayType = item?.playType || order.playType || '';
    const cleanPType = effectivePlayType.replace(/\s*\(.*?\)\s*/g, '').trim().toLowerCase();
    const w2Set = new Set(wNumbers.map(n => String(n).trim().padStart(2, '0').slice(-2)));

    if (cleanPType.includes('trượt') || cleanPType.includes('truot')) {
      let reqCount = 4;
      if (cleanPType.includes('10')) reqCount = 10;
      else if (cleanPType.includes('8')) reqCount = 8;
      else if (cleanPType.includes('6')) reqCount = 6;
      return flatNums.length >= reqCount && flatNums.every(n => !w2Set.has(n.padStart(2, '0')));
    }

    if (
      (cleanPType.includes('xiên') || cleanPType.includes('xien')) &&
      !cleanPType.includes('đb') && !cleanPType.includes('db') &&
      !cleanPType.includes('giải 1') && !cleanPType.includes('g1') &&
      !cleanPType.includes('3 càng') && !cleanPType.includes('4 càng')
    ) {
      let reqCount = 2;
      if (cleanPType.includes('3')) reqCount = 3;
      if (cleanPType.includes('4')) reqCount = 4;
      const hasAmp = rawNums.some(s => String(s || '').includes('&'));
      if (hasAmp) {
        return rawNums.some(s => isNumberMatchCMS(String(s), order.gameType, wNumbers, effectivePlayType));
      }
      return flatNums.filter(n => w2Set.has(n.padStart(2, '0'))).length >= reqCount;
    }

    return flatNums.some(n => isNumberMatchCMS(n, order.gameType, wNumbers, effectivePlayType));
  }

  // --- KENO (Cơ bản, Bao Keno, Chẵn Lẻ / Lớn Nhỏ) ---
  if (gType.includes('keno')) {
    const effectivePlayType = (item?.playType || order.playType || '').toLowerCase();
    const isClLn =
      gType === 'clln_keno' ||
      effectivePlayType.includes('chẵn') ||
      effectivePlayType.includes('lớn') ||
      rawNums.some((s: any) => isNaN(parseInt(String(s || '').trim(), 10)));
    if (isClLn) {
      return rawNums.some((s: any) => isNumberMatchCMS(String(s || ''), order.gameType, wNumbers, item?.playType || order.playType));
    }

    const wSet = new Set(wNumbers.map(n => String(n).trim().padStart(2, '0')));
    const matchCount = flatNums.filter(n => wSet.has(n.padStart(2, '0'))).length;

    if (gType === 'bao_keno' || effectivePlayType.includes('bao')) {
      const bacMatch = (item?.playType || order.playType || '').match(/Bậc\s+(\d+)/i);
      const baoBac = bacMatch ? parseInt(bacMatch[1], 10) : (flatNums.length <= 10 ? flatNums.length : 2);
      return matchCount >= baoBac;
    }

    const bac = flatNums.length;
    if (bac === 1) return matchCount >= 1;
    if (bac === 2) return matchCount === 2;
    if (bac === 3 || bac === 4) return matchCount >= 2;
    if (bac === 5 || bac === 6) return matchCount >= 3;
    if (bac === 7) return matchCount >= 4;
    if (bac >= 8 && bac <= 10) return matchCount >= 5 || matchCount === 0;
    return matchCount >= 2;
  }

  // --- POWER / MEGA ---
  if (gType.includes('power') || gType.includes('mega') || gType.includes('655') || gType.includes('645')) {
    const main6 = new Set(wNumbers.slice(0, 6).map(n => String(n).trim().padStart(2, '0')));
    const matchCount = flatNums.filter(n => main6.has(n.padStart(2, '0'))).length;
    return matchCount >= 3;
  }

  // --- ĐIỆN TOÁN 6X36 / BAO 6X36 ---
  if (gType.includes('636')) {
    const main6 = new Set(wNumbers.slice(0, 6).map(n => String(n).trim().padStart(2, '0')));
    const matchCount = flatNums.filter(n => main6.has(n.padStart(2, '0'))).length;
    if (flatNums.length === 4) return main6.size >= 2;
    if (flatNums.length === 5) return matchCount >= 1;
    return matchCount >= 2;
  }

  // --- MAX 3D / 4D ---
  if (gType.includes('max_3d') || gType.includes('max_4d')) {
    const wSet = new Set(wNumbers.map(n => String(n).trim()));
    return flatNums.some(n => wSet.has(n));
  }

  // --- BINGO 18 ---
  if (gType.includes('bingo')) {
    const effectivePlayType = item?.playType || order.playType;
    return flatNums.some(n => isBingo18BetMatchCMS(n, wNumbers, effectivePlayType));
  }

  // Mặc định
  const w2Set = new Set(wNumbers.map(n => String(n).trim().slice(-2)));
  return flatNums.some(n => wNumbers.includes(n) || w2Set.has(n.padStart(2, '0')));
};

export default function OrderManagement() {
  const { isMasterAdmin } = useAuthStore();
  const isMaster = isMasterAdmin();

  const [orders, setOrders] = useState<Order[]>([]);
  const [drawMap, setDrawMap] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);

  const [uploadModalVisible, setUploadModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [editResultModalVisible, setEditResultModalVisible] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editResultStatus, setEditResultStatus] = useState<'win' | 'lose' | 'pending' | 'cancelled'>('pending');
  const [editPrizeAmount, setEditPrizeAmount] = useState<number>(0);
  const [editReason, setEditReason] = useState<string>('');
  const [editAdjustBalance, setEditAdjustBalance] = useState<boolean>(true);
  const [submittingEdit, setSubmittingEdit] = useState<boolean>(false);

  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [selectedResultOrder, setSelectedResultOrder] = useState<Order | null>(null);
  const [fileList, setFileList] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [ticketLink, setTicketLink] = useState('');

  const [arbitrageModalVisible, setArbitrageModalVisible] = useState(false);
  const [arbitrageUsername, setArbitrageUsername] = useState('');
  const [arbitrageResults, setArbitrageResults] = useState<any[]>([]);

  const [searchText, setSearchText] = useState('');

  const [selectedTicketOrder, setSelectedTicketOrder] = useState<any>(null);
  const [ticketModalVisible, setTicketModalVisible] = useState(false);
  const [autoOpenOrderId, setAutoOpenOrderId] = useState<string | null>(null);

  const [resultFilter, setResultFilter] = useState<string>('all');
  const [provinceFilter, setProvinceFilter] = useState<string>('all');
  const [gameTypeFilter, setGameTypeFilter] = useState<string>('all');

  const [minBet, setMinBet] = useState('');
  const [minWin, setMinWin] = useState('');
  const [playTypeFilter, setPlayTypeFilter] = useState('');
  const [orderIdFilter, setOrderIdFilter] = useState('');
  const [numberFilter, setNumberFilter] = useState('');
  const [drawCodeFilter, setDrawCodeFilter] = useState('');

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [totalOrders, setTotalOrders] = useState<number>(0);
  const [isServerPaginated, setIsServerPaginated] = useState<boolean>(false);
  const [provincesList, setProvincesList] = useState<string[]>([]);

  useEffect(() => {
    api.get('/provinces/admin').then(res => {
      if (Array.isArray(res.data)) {
        setProvincesList(res.data.map((p: any) => p.name).filter(Boolean));
      }
    }).catch(() => { });
  }, []);

  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [summaryData, setSummaryData] = useState({
    totalTickets: 0,
    totalSales: 0,
    totalPrize: 0,
    totalLoss: 0,
    winCount: 0,
    loseCount: 0,
    pendingCount: 0,
    cancelledCount: 0
  });

  const [userSummaryData, setUserSummaryData] = useState<{
    totalTickets: number;
    totalSales: number;
    totalPrize: number;
    totalLoss: number;
    winCount: number;
    loseCount: number;
    pendingCount: number;
    cancelledCount: number;
  } | null>(null);
  const [searchedKeyword, setSearchedKeyword] = useState<string>('');
  const [loadingUserSummary, setLoadingUserSummary] = useState<boolean>(false);
  const fetchOrdersSeqRef = useRef(0);
  const fetchUserSummarySeqRef = useRef(0);

  const fetchSummary = async (range = dateRange) => {
    try {
      const params: any = {};
      if (range && range[0] && range[1]) {
        params.startDate = range[0].format('YYYY-MM-DD');
        params.endDate = range[1].format('YYYY-MM-DD');
      }
      const res = await api.get('/orders/admin/summary', { params });
      setSummaryData(res.data);
    } catch (error) {
      console.error('Error fetching summary:', error);
    }
  };

  const fetchUserSummary = async (
    searchVal: string,
    range = dateRange,
    resFilter = resultFilter,
    provFilter = provinceFilter,
    betMin = minBet,
    winMin = minWin,
    pTypeFilter = playTypeFilter,
    ordIdFilter = orderIdFilter,
    numFilter = numberFilter,
    dCodeFilter = drawCodeFilter,
    gTypeFilter = gameTypeFilter
  ) => {
    const reqSeq = ++fetchUserSummarySeqRef.current;
    const trimmed = (searchVal || '').trim();
    if (!trimmed) {
      setUserSummaryData(null);
      setSearchedKeyword('');
      return;
    }
    try {
      setLoadingUserSummary(true);
      const params: any = { search: trimmed };
      if (range && range[0] && range[1]) {
        params.startDate = range[0].format('YYYY-MM-DD');
        params.endDate = range[1].format('YYYY-MM-DD');
      }
      if (resFilter && resFilter !== 'all') params.result = resFilter;
      if (provFilter && provFilter !== 'all') params.province = provFilter;
      if (gTypeFilter && gTypeFilter !== 'all') params.gameType = gTypeFilter;
      if (betMin) params.minBet = betMin;
      if (winMin) params.minWin = winMin;
      if (pTypeFilter && String(pTypeFilter).trim()) params.playType = String(pTypeFilter).trim();
      if (ordIdFilter && String(ordIdFilter).trim()) params.orderId = String(ordIdFilter).trim();
      if (numFilter && String(numFilter).trim()) params.number = String(numFilter).trim();
      if (dCodeFilter && String(dCodeFilter).trim()) params.drawCode = String(dCodeFilter).trim();

      const res = await api.get('/orders/admin/summary', { params });
      if (reqSeq !== fetchUserSummarySeqRef.current) return;
      let data = res.data;

      // Safety check: if remote backend returned global data ignoring search
      if (summaryData.totalTickets > 0 && data.totalTickets === summaryData.totalTickets && orders.length > 0) {
        let uTickets = 0;
        let uSales = 0;
        let uPrize = 0;
        let uWin = 0;
        let uLose = 0;
        let uPending = 0;
        let uCancelled = 0;

        orders.forEach((o: any) => {
          if (o.status === 'cancelled') {
            uCancelled++;
            return;
          }
          uTickets++;
          uSales += o.totalCost || 0;
          if (o.isWinner || (o.prizeAmount && o.prizeAmount > 0)) {
            uPrize += o.prizeAmount || 0;
            uWin++;
          } else if (!o.winningNumbers || o.winningNumbers.length === 0) {
            uPending++;
          } else {
            uLose++;
          }
        });

        data = {
          totalTickets: totalOrders > 0 ? totalOrders : uTickets,
          totalSales: uSales,
          totalPrize: uPrize,
          totalLoss: uSales - uPrize,
          winCount: uWin,
          loseCount: uLose,
          pendingCount: uPending,
          cancelledCount: uCancelled
        };
      }

      setUserSummaryData(data);
      setSearchedKeyword(trimmed);
    } catch (err) {
      console.error('Error fetching user summary:', err);
    } finally {
      setLoadingUserSummary(false);
    }
  };

  const fetchOrders = async (
    pageIndex: number = currentPage,
    limitCount: number = pageSize,
    searchValue: string = searchText,
    range = dateRange,
    resFilter: string = resultFilter,
    provFilter: string = provinceFilter,
    betMin: string = minBet,
    winMin: string = minWin,
    pTypeFilter: string = playTypeFilter,
    ordIdFilter: string = orderIdFilter,
    numFilter: string = numberFilter,
    dCodeFilter: string = drawCodeFilter,
    gTypeFilter: string = gameTypeFilter
  ) => {
    const reqSeq = ++fetchOrdersSeqRef.current;
    try {
      setLoading(true);
      const params: any = {
        page: pageIndex,
        limit: limitCount,
      };
      if (range && range[0] && range[1]) {
        params.startDate = range[0].format('YYYY-MM-DD');
        params.endDate = range[1].format('YYYY-MM-DD');
      }
      if (searchValue && String(searchValue).trim()) params.search = String(searchValue).trim();
      if (resFilter && resFilter !== 'all') params.result = resFilter;
      if (provFilter && provFilter !== 'all') params.province = provFilter;
      if (gTypeFilter && gTypeFilter !== 'all') params.gameType = gTypeFilter;
      if (betMin) params.minBet = betMin;
      if (winMin) params.minWin = winMin;
      if (pTypeFilter && String(pTypeFilter).trim()) params.playType = String(pTypeFilter).trim();
      if (ordIdFilter && String(ordIdFilter).trim()) params.orderId = String(ordIdFilter).trim();
      if (numFilter && String(numFilter).trim()) params.number = String(numFilter).trim();
      if (dCodeFilter && String(dCodeFilter).trim()) params.drawCode = String(dCodeFilter).trim();

      const res = await api.get('/orders/admin', { params });
      if (reqSeq !== fetchOrdersSeqRef.current) return;
      if (res.data && Array.isArray(res.data.orders)) {
        setOrders(res.data.orders);
        setTotalOrders(res.data.total ?? res.data.orders.length);
        setIsServerPaginated(true);
      } else if (Array.isArray(res.data)) {
        setOrders(res.data);
        setTotalOrders(res.data.length);
        setIsServerPaginated(false);
      }
    } catch (error) {
      if (reqSeq !== fetchOrdersSeqRef.current) return;
      console.error('Error fetching orders:', error);
      message.error('Lỗi khi tải danh sách vé');
    } finally {
      if (reqSeq === fetchOrdersSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    setCurrentPage(1);
    fetchOrders(1, pageSize, searchText, dateRange, resultFilter, provinceFilter, minBet, minWin, playTypeFilter, orderIdFilter, numberFilter, drawCodeFilter, gameTypeFilter);
    fetchSummary(dateRange);
  }, [dateRange]);

  useEffect(() => {
    const fetchDrawsMap = async () => {
      try {
        const res = await api.get('/draws/admin', { params: { limit: 500 } });
        const list = res.data?.data || (Array.isArray(res.data) ? res.data : []);
        const map: Record<string, any> = {};
        list.forEach((d: any) => {
          if (d._id) map[d._id] = d;
          if (d.drawCode) {
            map[d.drawCode] = d;
            const raw = String(d.drawCode).replace(/^#/, '');
            map[raw] = d;
            map[`#${raw}`] = d;
          }
        });
        setDrawMap(map);
      } catch (err) {
        // Silently catch if not supported
      }
    };
    fetchDrawsMap();
  }, []);

  const handleOpenUpload = (record: Order) => {
    setSelectedOrder(record);
    setFileList([]);
    setTicketLink('');
    setUploadModalVisible(true);
  };

  const handleUpload = async () => {
    if (!selectedOrder || (fileList.length === 0 && !ticketLink)) {
      message.warning('Vui lòng chọn ảnh hoặc nhập link ảnh');
      return;
    }

    try {
      setUploading(true);
      let imageUrl = ticketLink;

      if (fileList.length > 0) {
        const formData = new FormData();
        formData.append('image', fileList[0].originFileObj);

        const uploadRes = await api.post('/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        imageUrl = uploadRes.data.url;
      }

      if (imageUrl && !imageUrl.startsWith('http://') && !imageUrl.startsWith('https://')) {
        const baseUrl = api.defaults.baseURL?.replace(/\/api\/?$/, '') || '';
        imageUrl = `${baseUrl}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
      }

      await api.put(`/orders/admin/${selectedOrder._id}`, {
        status: 'completed',
        ticketImageUrl: imageUrl
      });

      message.success('Tải ảnh và hoàn thành đơn thành công');
      setUploadModalVisible(false);
      fetchOrders();
    } catch (error: any) {
      console.error(error);
      message.error(error.response?.data?.message || 'Có lỗi xảy ra khi upload vé');
    } finally {
      setUploading(false);
    }
  };

  const handleOpenEditResult = (record: Order) => {
    setEditingOrder(record);
    const res = getOrderResult(record);
    setEditResultStatus(res);
    setEditPrizeAmount(record.prizeAmount || 0);
    setEditReason(record.adminNote || '');
    setEditAdjustBalance(true);
    setEditResultModalVisible(true);
  };

  const handleSubmitEditResult = async () => {
    if (!editingOrder) return;
    if (!editReason || !editReason.trim()) {
      message.error('Vui lòng nhập lý do/ghi chú sửa kết quả để lưu vào Nhật ký hoạt động');
      return;
    }

    if (editResultStatus === 'win' && (!editPrizeAmount || editPrizeAmount <= 0)) {
      message.error('Vui lòng nhập số tiền thắng lớn hơn 0 khi chọn trạng thái Thắng');
      return;
    }

    try {
      setSubmittingEdit(true);
      const isWin = editResultStatus === 'win';
      const prize = isWin ? Number(editPrizeAmount) || 0 : 0;
      let targetStatus = editingOrder.status;
      if (editResultStatus === 'win' || editResultStatus === 'lose') {
        targetStatus = 'completed';
      } else if (editResultStatus === 'pending') {
        targetStatus = 'pending';
      } else if (editResultStatus === 'cancelled') {
        targetStatus = 'cancelled';
      }

      await api.put(`/orders/admin/${editingOrder._id}`, {
        isWinner: isWin,
        prizeAmount: prize,
        status: targetStatus,
        note: editReason.trim(),
        adjustBalance: editAdjustBalance
      });

      message.success('Đã cập nhật vé cược và ghi nhận vào Lịch sử hoạt động thành công!');
      setEditResultModalVisible(false);
      setEditingOrder(null);
      fetchOrders();
      fetchSummary();
      if (searchedKeyword) {
        fetchUserSummary(searchedKeyword);
      }
    } catch (error: any) {
      console.error('Update order result error:', error);
      message.error(error.response?.data?.message || 'Có lỗi xảy ra khi cập nhật vé cược');
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleCheckArbitrage = () => {
    const groups: Record<string, { numbers: Set<string>, orders: any[] }> = {};

    filteredOrders.forEach(order => {
      const province = order.provinceName || order.gameType;
      const { displayCode, displayDate } = getOrderDrawInfo(order, drawMap);
      const draw = displayCode || displayDate || order.drawDate || order.drawId || 'unknown-draw';

      const processItems = (playType: string, nums: string[]) => {
        if (!nums || nums.length === 0) return;
        const numLen = nums[0].length;

        const key = `${province}|${draw}|${playType}|len${numLen}`;
        if (!groups[key]) {
          groups[key] = { numbers: new Set(), orders: [] };
        }

        nums.forEach(n => groups[key].numbers.add(n));
        groups[key].orders.push(order);
      };

      if (order.items && order.items.length > 0) {
        order.items.forEach(item => {
          const pt = order.playType || 'Vé cơ bản';
          processItems(pt, item.numbers);
        });
      } else if (order.numbers && order.numbers.length > 0) {
        processItems(order.playType || 'Vé cơ bản', order.numbers);
      } else {
        processItems(order.playType || 'Vé cơ bản', ['N/A']);
      }
    });

    const results: any[] = [];
    Object.keys(groups).forEach(key => {
      const g = groups[key];
      const parts = key.split('|');
      const province = parts[0];
      const draw = parts[1];
      const playType = parts[2];

      const hasArbitrageUser = arbitrageUsername
        ? g.orders.some(o => (o.user?.name || o.user?.phone || o.user?.username || '').toLowerCase().includes(arbitrageUsername.toLowerCase()))
        : false;

      // condition to flag: either the admin specifically searched a user and that user is in this group,
      // OR they covered the max numbers and there's more than 1 unique user involved.
      // (When no username searched, we just fallback to groups with > 1 user, wait, we don't know maxCount easily for Chẵn Lẻ,
      // so if no username is provided, we just show groups that have > 1 unique users.)
      const uniqueUsers = new Set(g.orders.map(o => o.user?._id)).size;

      if (hasArbitrageUser || (!arbitrageUsername && uniqueUsers > 1)) {
        // filter orders if a username is searched, wait, no, show ALL orders in that group to see the opposing bets!
        results.push({
          province,
          draw,
          playType,
          orders: g.orders
        });
      }
    });

    setArbitrageResults(results);
    setArbitrageModalVisible(true);
  };

  const handleExportExcel = async () => {
    try {
      setLoading(true);
      if (!dateRange || dateRange.length < 2 || !dateRange[0] || !dateRange[1]) {
        message.warning('Vui lòng chọn khoảng thời gian cần xuất dữ liệu');
        setLoading(false);
        return;
      }

      const params: any = {
        startDate: dateRange[0].format('YYYY-MM-DD'),
        endDate: dateRange[1].format('YYYY-MM-DD'),
      };
      if ((searchText || '').trim()) params.search = searchText.trim();
      if (resultFilter && resultFilter !== 'all') params.result = resultFilter;
      if (provinceFilter && provinceFilter !== 'all') params.province = provinceFilter;
      if (gameTypeFilter && gameTypeFilter !== 'all') params.gameType = gameTypeFilter;
      if (minBet) params.minBet = minBet;
      if (minWin) params.minWin = minWin;
      if ((playTypeFilter || '').trim()) params.playType = playTypeFilter.trim();
      if ((orderIdFilter || '').trim()) params.orderId = orderIdFilter.trim();
      if ((numberFilter || '').trim()) params.number = numberFilter.trim();
      if ((drawCodeFilter || '').trim()) params.drawCode = drawCodeFilter.trim();
      const res = await api.get('/orders/admin', { params });
      const startDate = dateRange[0].startOf('day');
      const endDate = dateRange[1].endOf('day');
      const rawExportOrders = Array.isArray(res.data) ? res.data : (res.data?.orders || []);

      const allOrders = rawExportOrders.filter((o: Order) => {
        const orderDate = dayjs(o.createdAt);
        return (orderDate.isSame(startDate) || orderDate.isAfter(startDate)) &&
          (orderDate.isSame(endDate) || orderDate.isBefore(endDate));
      });

      if (allOrders.length === 0) {
        message.warning('Không có dữ liệu trong khoảng thời gian này');
        setLoading(false);
        return;
      }

      const exportData = allOrders.map((o: Order) => {
        let count = 0;
        if (o.items && o.items.length > 0) {
          o.items.forEach((item: any) => count += item.numbers.length);
        } else if (o.numbers) {
          count = o.numbers.length;
        }
        let rawCost = 0;
        let c = 0;
        let providedBaseCost: number | undefined;

        if (o.items && o.items.length > 0) {
          rawCost = o.items[0].cost;
          providedBaseCost = o.items[0].baseCost;
          c = o.items[0].numbers.length;
        } else if (o.numbers && o.numbers.length > 0) {
          rawCost = o.totalCost;
          c = o.numbers.length;
        }

        const vietlottGames = [
          'keno', 'bao_keno', 'clln_keno',
          'power', 'mega',
          'max_3d', 'max_3d_pro', 'max_3d_plus', 'max_4d',
          'bingo18',
          'lotto', 'lotto_535', 'lotto_570'
        ];
        const gType = (o.gameType || '').toLowerCase();
        const isVietlott = vietlottGames.some(vg => gType.includes(vg));

        const calculatedBase = calculateCostPerNum(o);
        const costPerNum = calculatedBase !== undefined && calculatedBase > 0 ? calculatedBase : '--';

        const exportRow: any = {
          'Mã Đơn': o.orderId,
          'Khách Hàng': o.user?.name,
          'SĐT': o.user?.phone,
          'Tỉnh/Đài': o.provinceName || o.gameType,
          'Loại Cược': o.playType || 'Vé cơ bản',
          'Ngày Mua': dayjs(o.createdAt).format('DD/MM/YYYY HH:mm:ss'),
          'Số Con': count,
          'Tiền/1Con': costPerNum,
          'Tổng Tiền Cược': o.totalCost,
          'Tiền Thắng': o.prizeAmount || 0,
          'Trạng Thái': o.status === 'pending' ? 'Chờ KQ' : o.isWinner === true ? 'Thắng' : o.isWinner === false ? 'Thua' : o.status === 'cancelled' ? 'Đã huỷ' : 'Đã in',
        };

        const { displayCode, displayDate } = getOrderDrawInfo(o, drawMap);
        const drawText = [displayCode, displayDate].filter(Boolean).join(' - ') || '-';
        exportRow['Kỳ Quay'] = drawText;
        return exportRow;
      });

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Orders');
      XLSX.writeFile(workbook, `Danh_sach_don_hang_${dayjs().format('DD_MM_YYYY')}.xlsx`);
    } catch (err) {
      console.error(err);
      message.error('Lỗi xuất dữ liệu');
    } finally {
      setLoading(false);
    }
  };


  const provinceOptions = useMemo(() => {
    const set = new Set<string>(provincesList);
    orders.forEach(o => {
      const prov = getOrderProvinceName(o);
      if (prov && prov !== '-') set.add(prov);
    });
    return Array.from(set).sort().map(p => ({
      label: p,
      value: p
    }));
  }, [provincesList, orders]);

  const playTypeOptions = useMemo(() => {
    const defaultTypes = [
      'Lô 2 số', 'Lô 2 số đầu', 'Lô 2 số 1k', 'Lô 2 số đầu 1k',
      'Lô Giải 3', 'Lô Giải 4', 'Lô Giải 5', 'Lô Giải 6',
      'Lô 3 số', 'Lô 4 số',
      'Đề ĐB', 'Đề Đầu ĐB', 'Đề giải 1', 'Đề đầu giải 1',
      'Đề giải 7', 'Đề giải 8', 'Đề đầu', 'Đề đuôi', 'Đề đầu đuôi',
      'Xiên ĐB', 'Xiên giải 1', 'Xiên 2', 'Xiên 3', 'Xiên 4',
      '3 Càng ĐB', '3 Càng đầu ĐB', '3 Càng giải 1', '3 Càng đầu giải 1',
      '3 Càng giải 6', '3 Càng giải 7', '3 Càng đầu đuôi',
      'Xiên 3 càng ĐB', 'Xiên 3 càng giải 1',
      '4 Càng ĐB', '4 Càng đầu ĐB', '4 Càng giải 1', '4 Càng đầu giải 1',
      'Xiên 4 càng ĐB', 'Xiên 4 càng giải 1',
      'Lô Trượt Xiên 4', 'Lô Trượt Xiên 6', 'Lô Trượt Xiên 8', 'Lô Trượt Xiên 10',
    ];
    const set = new Set<string>(defaultTypes);
    orders.forEach(o => {
      if (o.playType) set.add(o.playType);
    });
    return Array.from(set).map(t => ({ label: t, value: t }));
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const pTypeSearch = (playTypeFilter || '').trim().toLowerCase();
    const ordIdSearch = (orderIdFilter || '').trim().replace(/^#/, '').toLowerCase();
    const numSearchTokens = (numberFilter || '').trim().split(/[,;\s]+/).map(s => s.trim().toLowerCase()).filter(Boolean);
    const drawSearch = (drawCodeFilter || '').trim().replace(/^#/, '').toLowerCase();

    return orders.filter(o => {
      if (minBet && o.totalCost < Number(minBet)) return false;
      if (minWin && (o.prizeAmount || 0) < Number(minWin)) return false;
      if (resultFilter !== 'all') {
        const res = getOrderResult(o);
        if (res !== resultFilter) return false;
      }
      if (provinceFilter !== 'all') {
        const prov = getOrderProvinceName(o);
        if (prov !== provinceFilter) return false;
      }
      if (!matchesOrderGameTypeFilter(o, gameTypeFilter)) {
        return false;
      }
      if (pTypeSearch) {
        const pt = (o.playType || '').toLowerCase();
        const hasItemPt = Array.isArray(o.items) && o.items.some((it: any) => (it?.playType || '').toLowerCase().includes(pTypeSearch));
        if (!pt.includes(pTypeSearch) && !hasItemPt) return false;
      }
      if (ordIdSearch && !(o.orderId || '').toLowerCase().includes(ordIdSearch)) {
        return false;
      }
      if (numSearchTokens.length > 0) {
        const allOrderNums: string[] = [];
        if (Array.isArray(o.items)) {
          o.items.forEach((it: any) => {
            if (Array.isArray(it.numbers)) {
              it.numbers.forEach((n: any) => {
                String(n).split(/[&,;\s]+/).forEach(p => {
                  const clean = p.trim().toLowerCase();
                  if (clean) allOrderNums.push(clean);
                });
              });
            }
          });
        }
        if (Array.isArray(o.numbers)) {
          o.numbers.forEach((n: any) => {
            String(n).split(/[&,;\s]+/).forEach(p => {
              const clean = p.trim().toLowerCase();
              if (clean) allOrderNums.push(clean);
            });
          });
        }
        if (!numSearchTokens.some(tok => allOrderNums.includes(tok))) return false;
      }
      if (drawSearch) {
        const { displayCode, displayDate } = getOrderDrawInfo(o, drawMap);
        const hay = `${o.drawCode || ''} ${o.drawId || ''} ${o.drawDate || ''} ${displayCode || ''} ${displayDate || ''}`.toLowerCase();
        if (!hay.includes(drawSearch)) return false;
      }
      return true;
    });
  }, [orders, minBet, minWin, resultFilter, provinceFilter, gameTypeFilter, playTypeFilter, orderIdFilter, numberFilter, drawCodeFilter, drawMap]);

  const applyOrderFilters = (overrides: {
    search?: string;
    result?: string;
    province?: string;
    gameType?: string;
    minBet?: string;
    minWin?: string;
    playType?: string;
    orderId?: string;
    number?: string;
    drawCode?: string;
    range?: [dayjs.Dayjs, dayjs.Dayjs] | null;
  } = {}) => {
    const nextSearch = overrides.search !== undefined ? overrides.search : searchText;
    const nextResult = overrides.result !== undefined ? overrides.result : resultFilter;
    const nextProvince = overrides.province !== undefined ? overrides.province : provinceFilter;
    const nextGameType = overrides.gameType !== undefined ? overrides.gameType : gameTypeFilter;
    const nextMinBet = overrides.minBet !== undefined ? overrides.minBet : minBet;
    const nextMinWin = overrides.minWin !== undefined ? overrides.minWin : minWin;
    const nextPlayType = overrides.playType !== undefined ? overrides.playType : playTypeFilter;
    const nextOrderId = overrides.orderId !== undefined ? overrides.orderId : orderIdFilter;
    const nextNumber = overrides.number !== undefined ? overrides.number : numberFilter;
    const nextDrawCode = overrides.drawCode !== undefined ? overrides.drawCode : drawCodeFilter;
    const nextRange = overrides.range !== undefined ? overrides.range : dateRange;

    setCurrentPage(1);
    fetchOrders(
      1,
      pageSize,
      nextSearch,
      nextRange,
      nextResult,
      nextProvince,
      nextMinBet,
      nextMinWin,
      nextPlayType,
      nextOrderId,
      nextNumber,
      nextDrawCode,
      nextGameType
    );
    if (nextSearch.trim()) {
      fetchUserSummary(
        nextSearch,
        nextRange,
        nextResult,
        nextProvince,
        nextMinBet,
        nextMinWin,
        nextPlayType,
        nextOrderId,
        nextNumber,
        nextDrawCode,
        nextGameType
      );
    }
  };

  const handleResultFilterChange = (val: string) => {
    setResultFilter(val);
    applyOrderFilters({ result: val });
  };

  const handleProvinceFilterChange = (val: string) => {
    const nextVal = val || 'all';
    setProvinceFilter(nextVal);
    applyOrderFilters({ province: nextVal });
  };

  const handleGameTypeFilterChange = (val: string) => {
    const nextVal = val || 'all';
    setGameTypeFilter(nextVal);
    applyOrderFilters({ gameType: nextVal });
  };

  const handleSearch = (value: string) => {
    setSearchText(value);
    setCurrentPage(1);
    fetchOrders(1, pageSize, value, dateRange, resultFilter, provinceFilter, minBet, minWin, playTypeFilter, orderIdFilter, numberFilter, drawCodeFilter, gameTypeFilter);
    fetchUserSummary(value, dateRange, resultFilter, provinceFilter, minBet, minWin, playTypeFilter, orderIdFilter, numberFilter, drawCodeFilter, gameTypeFilter);
  };

  const handleMinFilterApply = () => {
    applyOrderFilters();
  };

  const handleResetFilters = () => {
    setMinBet('');
    setMinWin('');
    setPlayTypeFilter('');
    setOrderIdFilter('');
    setNumberFilter('');
    setDrawCodeFilter('');
    setResultFilter('all');
    setProvinceFilter('all');
    setGameTypeFilter('all');
    setSearchText('');
    setSearchedKeyword('');
    setUserSummaryData(null);
    setDateRange(null);
    setCurrentPage(1);
    fetchOrders(1, pageSize, '', null, 'all', 'all', '', '', '', '', '', '', 'all');
    fetchSummary(null);
  };

  useEffect(() => {
    const handleOpenOrder = (e: any) => {
      const { orderId, date } = e.detail;
      setSearchText(orderId);
      if (date) {
        setDateRange([dayjs(date).startOf('day'), dayjs(date).endOf('day')]);
      }
      setAutoOpenOrderId(orderId);
    };
    window.addEventListener('openOrder', handleOpenOrder);
    return () => window.removeEventListener('openOrder', handleOpenOrder);
  }, []);

  useEffect(() => {
    if (autoOpenOrderId && filteredOrders.length > 0) {
      const order = filteredOrders.find((o: any) => o.orderId === autoOpenOrderId);
      if (order) {
        setSelectedTicketOrder(order);
        setTicketModalVisible(true);
        setAutoOpenOrderId(null);
      }
    }
  }, [filteredOrders, autoOpenOrderId]);
  const columns: any = [
    {
      fixed: 'left',
      title: 'Khách hàng',
      key: 'user',
      render: (_: any, record: Order) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <div
            style={{
              cursor: record.user?.phone ? 'pointer' : 'default',
              padding: '4px 8px',
              borderRadius: '4px',
              backgroundColor: '#f0f5ff',
              display: 'inline-block'
            }}
            onClick={() => {
              if (record.user?.phone) {
                localStorage.setItem('userSearchPhone', record.user.phone);
                window.dispatchEvent(new CustomEvent('changeTab', { detail: 'users' }));
                window.dispatchEvent(new CustomEvent('openUserDetail', { detail: { phone: record.user.phone } }));
              }
            }}
            title="Bấm để xem chi tiết tài khoản khách hàng này"
          >
            <div style={{ fontWeight: 'bold', color: '#1890ff' }}>{record.user?.name || '-'}</div>
            <div style={{ color: '#888', fontSize: 12 }}>{record.user?.phone || '-'}</div>
          </div>
          {(record.user?.name || record.user?.phone) && (
            <Button
              type="text"
              size="small"
              icon={<FilterOutlined style={{ color: '#1890ff', fontSize: 12 }} />}
              title="Lọc vé và xem thống kê của khách này"
              onClick={(e) => {
                e.stopPropagation();
                const uName = record.user?.name || record.user?.phone;
                setSearchText(uName);
                handleSearch(uName);
              }}
            />
          )}
        </div>
      ),
    },
    {
      title: 'Tỉnh/Đài',
      key: 'province',
      filters: provinceOptions.map(p => ({ text: p.value, value: p.value })),
      filterSearch: true,
      onFilter: (value: any, record: Order) => getOrderProvinceName(record) === value,
      render: (_: any, record: Order) => {
        const name = getOrderProvinceName(record);
        return <strong>{name}</strong>;
      },
    },
    {
      title: 'Kỳ quay',
      key: 'draw',
      width: 140,
      render: (_: any, record: Order) => {
        const { displayCode, displayDate } = getOrderDrawInfo(record, drawMap);
        return (
          <div>
            {displayCode && (
              <div>
                <strong style={{ color: '#dc2626', fontSize: 13, letterSpacing: '0.2px' }}>
                  {displayCode}
                </strong>
              </div>
            )}
            {displayDate && (
              <div
                style={{
                  fontSize: 12,
                  color: displayCode ? '#64748b' : '#0f172a',
                  fontWeight: displayCode ? 400 : 600,
                  marginTop: displayCode ? 2 : 0,
                  whiteSpace: 'nowrap'
                }}
              >
                {displayDate}
              </div>
            )}
            {!displayCode && !displayDate && <span style={{ color: '#94a3b8' }}>-</span>}
          </div>
        );
      },
    },
    {
      title: 'Mã vé cược',
      dataIndex: 'orderId',
      key: 'orderId',
      render: (val: string) => <span style={{ color: '#1890ff' }}>{val}</span>,
    },
    {
      title: 'Loại cược',
      key: 'playType',
      render: (_: any, record: Order) => <Tag color="geekblue">{record.playType || 'Vé cơ bản'}</Tag>,
    },
    {
      title: 'Dãy số',
      key: 'numbers',
      render: (_: any, record: any) => {
        const wNumbers = getOrderWinningNumbers(record, drawMap);
        const winningSpecial = getOrderWinningSpecialNumber(record, wNumbers, drawMap);
        const hasWinningNumbers = wNumbers && wNumbers.length > 0;

        const renderSpecialTag = (sNum: string, sIdx: number) => {
          const isSpWin = hasWinningNumbers && isSpecialNumberMatchCMS(sNum, winningSpecial);
          return (
            <Tag
              key={`sp-${sIdx}`}
              style={{
                marginInlineEnd: 2,
                borderRadius: 12,
                padding: '0 7px',
                fontWeight: 700,
                backgroundColor: isSpWin ? '#cf1322' : '#fff7e6',
                color: isSpWin ? '#ffffff' : '#d46b08',
                border: isSpWin ? '2px solid #fadb14' : '1px solid #ffd591',
              }}
              title={isSpWin ? 'Số đặc biệt (TRÚNG)' : 'Số đặc biệt'}
            >
              ĐB: {String(sNum).trim().padStart(2, '0')}
            </Tag>
          );
        };

        const renderTag = (n: string, i: number, itemPlayType?: string, allNums?: any[]) => {
          const isWinNum = hasWinningNumbers && isNumberMatchCMS(n, record.gameType, wNumbers, itemPlayType || record.playType, allNums, i);
          return (
            <Tag
              key={i}
              color={isWinNum ? 'error' : 'blue'}
              style={{
                marginInlineEnd: 2,
                fontWeight: isWinNum ? 700 : 400,
                backgroundColor: isWinNum ? '#ff4d4f' : undefined,
                color: isWinNum ? '#ffffff' : undefined,
                borderColor: isWinNum ? '#ff4d4f' : undefined,
              }}
            >
              {n}
            </Tag>
          );
        };

        const renderNumbers = (nums: string[], item?: any) => {
          if (!nums || nums.length === 0) return null;
          const isItemWon = item ? checkItemIsWinningCMS(item, record, wNumbers) : (record.isWinner === true);
          const itemPlayType = item?.playType || record.playType;
          const itemSpecialNums: string[] = Array.isArray(item?.specialNumbers)
            ? item.specialNumbers.map((s: any) => String(s).trim()).filter(Boolean)
            : (Array.isArray(record?.specialNumbers) ? record.specialNumbers.map((s: any) => String(s).trim()).filter(Boolean) : []);
          const spHitCount = hasWinningNumbers ? itemSpecialNums.filter(s => isSpecialNumberMatchCMS(s, winningSpecial)).length : 0;

          if (nums.length <= 3) {
            return (
              <>
                {nums.map((n, i) => renderTag(n, i, itemPlayType, nums))}
                {itemSpecialNums.length > 0 && (
                  <>
                    <span style={{ color: '#cbd5e1', marginInline: 2 }}>|</span>
                    {itemSpecialNums.map((s, sIdx) => renderSpecialTag(s, sIdx))}
                  </>
                )}
                {isItemWon && (
                  <Tag
                    color="error"
                    style={{
                      fontWeight: 800,
                      fontSize: 10,
                      padding: '0 4px',
                      marginInlineStart: 2,
                      backgroundColor: '#ff4d4f',
                      color: '#fff',
                      borderColor: '#ff4d4f'
                    }}
                  >
                    TRÚNG
                  </Tag>
                )}
              </>
            );
          }

          const displayNums = nums.slice(0, 3);
          const hiddenCount = nums.length - 3;
          const hitCount = hasWinningNumbers ? nums.filter((n, i) => isNumberMatchCMS(n, record.gameType, wNumbers, itemPlayType, nums, i)).length : 0;
          const isKenoZeroWin =
            isItemWon &&
            hitCount === 0 &&
            spHitCount === 0 &&
            (record.gameType || '').toLowerCase().includes('keno') &&
            nums.length >= 8;
          const totalHitLabel =
            hitCount > 0 && spHitCount > 0
              ? `Trúng ${hitCount} số + ${spHitCount} ĐB`
              : spHitCount > 0
                ? `Trúng ${spHitCount} số ĐB`
                : isKenoZeroWin
                  ? 'Trúng 0 số (Hoàn thưởng)'
                  : isItemWon
                    ? `Trúng ${hitCount} số`
                    : `Khớp ${hitCount} số (Không trúng)`;

          return (
            <>
              {displayNums.map((n: string, i: number) => renderTag(n, i, itemPlayType, nums))}
              {itemSpecialNums.length > 0 && (
                <>
                  <span style={{ color: '#cbd5e1', marginInline: 2 }}>|</span>
                  {itemSpecialNums.map((s, sIdx) => renderSpecialTag(s, sIdx))}
                </>
              )}
              {isItemWon && (
                <Tag
                  color="error"
                  style={{
                    fontWeight: 800,
                    fontSize: 10,
                    padding: '0 4px',
                    marginInlineStart: 2,
                    backgroundColor: '#ff4d4f',
                    color: '#fff',
                    borderColor: '#ff4d4f'
                  }}
                >
                  TRÚNG
                </Tag>
              )}
              <Popover
                content={
                  <div style={{ maxWidth: 330, maxHeight: 360, overflowY: 'auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4, padding: '4px 0' }}>
                    {nums.map((n: string, i: number) => renderTag(n, i, itemPlayType, nums))}
                    {itemSpecialNums.length > 0 && (
                      <>
                        <span style={{ color: '#cbd5e1', marginInline: 2 }}>|</span>
                        {itemSpecialNums.map((s, sIdx) => renderSpecialTag(s, sIdx))}
                      </>
                    )}
                  </div>
                }
                title={
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span>
                      Tất cả số đã chọn ({nums.length} số{itemSpecialNums.length > 0 ? ` + ${itemSpecialNums.length} ĐB` : ''})
                    </span>
                    {(hitCount > 0 || spHitCount > 0) && (
                      <Tag
                        color={(isItemWon || spHitCount > 0) ? 'error' : 'default'}
                        style={{
                          margin: 0,
                          fontWeight: 700,
                          backgroundColor: (isItemWon || spHitCount > 0) ? '#ff4d4f' : '#f5f5f5',
                          color: (isItemWon || spHitCount > 0) ? '#fff' : '#595959',
                          borderColor: (isItemWon || spHitCount > 0) ? '#ff4d4f' : '#d9d9d9',
                        }}
                      >
                        {totalHitLabel}
                      </Tag>
                    )}
                  </div>
                }
              >
                <Tag color="cyan" style={{ cursor: 'pointer', marginInlineEnd: 2 }}>
                  + {hiddenCount} số nữa...
                </Tag>
              </Popover>
            </>
          );
        };

        if (record.items && record.items.length > 0) {
          const displayItems = record.items.slice(0, 1);
          const hiddenCount = record.items.length - displayItems.length;

          return (
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 8px' }}>
              {displayItems.map((item: any, idx: number) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
                  <strong style={{ marginRight: 4 }}>{item.id || String.fromCharCode(65 + idx)}:</strong>
                  {renderNumbers(item.numbers, item)}
                </div>
              ))}
              {hiddenCount > 0 && (
                <Tag
                  color="orange"
                  style={{ cursor: 'pointer', margin: 0 }}
                  onClick={() => {
                    setSelectedTicketOrder(record);
                    setTicketModalVisible(true);
                  }}
                >
                  + {hiddenCount} dãy số khác (Xem chi tiết)
                </Tag>
              )}
            </div>
          );
        }
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {renderNumbers(record.numbers)}
          </div>
        );
      },
    },
    {
      title: 'Số con',
      key: 'numCount',
      render: (_: any, record: Order) => {
        let count = 0;
        if (record.items && record.items.length > 0) {
          record.items.forEach(item => count += item.numbers.length);
        } else if (record.numbers) {
          count = record.numbers.length;
        }
        return <strong style={{ color: 'magenta' }}>{count}</strong>;
      },
    },
    {
      title: 'Số tiền/1con',
      key: 'costPerNum',
      render: (_: any, record: Order) => {
        const baseCost = calculateCostPerNum(record);
        if (baseCost !== undefined && baseCost > 0) {
          return <span style={{ fontWeight: '600' }}>{baseCost.toLocaleString('vi-VN')}đ</span>;
        }
        return '--';
      },
    },
    {
      title: 'Tiền cược (Tổng)',
      dataIndex: 'totalCost',
      key: 'totalCost',
      render: (val: number) => (
        <span style={{ color: 'red', fontWeight: 'bold' }}>
          {val.toLocaleString('vi-VN')}đ
        </span>
      ),
    },
    {
      title: 'Tiền thắng',
      key: 'prizeAmount',
      render: (_: any, record: Order) => (
        <Space size={4} align="center">
          <span style={{ color: record.isWinner ? '#52c41a' : 'gray', fontWeight: 'bold' }}>
            {record.isWinner && record.prizeAmount ? `${record.prizeAmount.toLocaleString('vi-VN')}đ` : (record.isWinner === false ? '0đ' : '-')}
          </span>
          {isMaster && (
            <Button
              type="text"
              size="small"
              icon={<EditOutlined style={{ color: '#1890ff', fontSize: 13 }} />}
              onClick={() => handleOpenEditResult(record)}
              title="Sửa tiền thắng & trạng thái (TK Master)"
            />
          )}
        </Space>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      filters: [
        { text: 'Chờ kết quả', value: 'pending' },
        { text: 'Thắng', value: 'win' },
        { text: 'Thua', value: 'lose' },
        { text: 'Đã in', value: 'completed' },
        { text: 'Đã huỷ', value: 'cancelled' },
      ],
      onFilter: (value: any, record: Order) => {
        if (value === 'win') return record.isWinner === true;
        if (value === 'lose') return record.isWinner === false;
        return record.status === value;
      },
      render: (_: any, record: Order) => {
        if (record.status === 'cancelled') return <Tag color="default">Đã huỷ</Tag>;
        if (record.status === 'pending') return <Tag color="orange">Chờ kết quả</Tag>;
        if (record.status === 'completed') {
          if (record.isWinner === true) return <Tag color="green">Thắng</Tag>;
          if (record.isWinner === false) return <Tag color="red">Thua</Tag>;
          return <Tag color="cyan">Đã in</Tag>;
        }
        return <Tag color="default">{record.status}</Tag>;
      },
    },
    {
      title: 'Ngày đặt',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (val: string) => new Date(val).toLocaleString('vi-VN'),
    },
    {
      title: 'Bảng KQ',
      key: 'checkResult',
      render: (_: any, record: Order) => {
        if (record.status === 'completed') {
          return <Button type="link" onClick={() => { setSelectedResultOrder(record); setResultModalVisible(true); }}>Bảng kết quả</Button>;
        }
        return <span style={{ color: 'gray' }}>Chưa có KQ</span>;
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      fixed: 'right' as const,
      width: 160,
      render: (_: any, record: Order) => (
        <Popover
          placement="left"
          trigger="click"
          content={
            <Space direction="vertical" size="small">

              <Button
                type="default"
                icon={<EyeOutlined />}
                onClick={() => {
                  setSelectedTicketOrder(record);
                  setTicketModalVisible(true);
                }}
                block
              >
                Chi tiết vé
              </Button>

              {(!record.ticketImageUrl && record.status !== 'cancelled') && (
                <Button
                  type="primary"
                  icon={<CameraOutlined />}
                  onClick={() => handleOpenUpload(record)}
                  block
                >
                  In & Chụp vé
                </Button>
              )}
              {record.ticketImageUrl && (
                <Button
                  type="dashed"
                  icon={<CheckCircleOutlined style={{ color: 'green' }} />}
                  onClick={() => {
                    let url = record.ticketImageUrl || '';
                    if (!url.startsWith('http')) {
                      const baseUrl = api.defaults.baseURL?.replace(/\/api$/, '') || 'http://localhost:5000';
                      url = `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
                    }
                    window.open(url, '_blank');
                  }}
                  block
                >
                  Xem vé
                </Button>
              )}

              {isMaster && (
                <Button
                  type="default"
                  danger
                  icon={<EditOutlined />}
                  onClick={() => handleOpenEditResult(record)}
                  block
                >
                  Ghi chú / Sửa kết quả
                </Button>
              )}
            </Space>
          }
        >
          <Button icon={<MoreOutlined />} />
        </Popover>
      ),
    },
    {
      title: 'Kết quả',
      key: 'result',
      fixed: 'right' as const,
      width: 120,
      render: (_: any, record: Order) => {
        const res = getOrderResult(record);
        let tag = <span style={{ color: '#aaa' }}>Chưa có KQ</span>;
        if (res === 'win') {
          tag = <span style={{ color: 'green', fontWeight: 'bold' }}>Thắng</span>;
        } else if (res === 'lose') {
          tag = <span style={{ color: 'red', fontWeight: 'bold' }}>Thua</span>;
        } else if (res === 'cancelled') {
          tag = <Tag color="default">Đã huỷ</Tag>;
        }
        return (
          <Space size={4} align="center">
            {tag}
            {isMaster && (
              <Button
                type="text"
                size="small"
                icon={<EditOutlined style={{ color: '#fa8c16', fontSize: 12 }} />}
                onClick={() => handleOpenEditResult(record)}
                title="Sửa kết quả vé (TK Master)"
              />
            )}
          </Space>
        );
      }
    }
  ];

  return (
    <div className="cms-page-container">
      <div className="cms-page-header" style={{ marginBottom: 12, flexShrink: 0 }}>
        <Title style={{ marginTop: 0, marginBottom: 0 }} level={4}>Quản lý Đặt vé (Orders)</Title>
      </div>

      <div className="cms-scroll-body" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', paddingRight: 4 }}>
        <div style={{ flex: 'none' }}>
          <Row gutter={16} style={{ marginBottom: 16 }}>
            <Col span={6}>
              <Card bordered={false}>
                <Statistic
                  title="Số vé bán ra"
                  value={summaryData.totalTickets}
                  valueStyle={{ color: '#1890ff' }}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card bordered={false}>
                <Statistic
                  title="Tổng cược"
                  value={summaryData.totalSales}
                  suffix="đ"
                  valueStyle={{ color: '#3f8600' }}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card bordered={false}>
                <Statistic
                  title="Tổng thắng"
                  value={summaryData.totalPrize}
                  suffix="đ"
                  valueStyle={{ color: '#cf1322' }}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card bordered={false}>
                <Statistic
                  title="Lợi nhuận"
                  value={summaryData.totalLoss}
                  suffix="đ"
                  valueStyle={{ color: '#d48806' }}
                />
              </Card>
            </Col>
          </Row>
        </div>

        <div className="cms-filter-bar" style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 12, background: '#fff', padding: 12, borderRadius: 8, boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
          {/* Hàng 1: Tìm kiếm & Lọc Kết quả & Tỉnh/Đài */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            <Input.Search
              placeholder="Tìm tên, SĐT, Mã vé, Mã kỳ..."
              style={{ width: 230 }}
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              onSearch={handleSearch}
              enterButton
              allowClear
            />

            <Space size="small">
              <span style={{ fontSize: 13, color: '#555' }}>Cược tối thiểu:</span>
              <Input
                placeholder="Số tiền..."
                style={{ width: 105 }}
                value={minBet}
                onChange={e => setMinBet(e.target.value)}
                onPressEnter={handleMinFilterApply}
                onBlur={handleMinFilterApply}
                allowClear
              />
            </Space>

            <Space size="small">
              <span style={{ fontSize: 13, color: '#555' }}>Thắng tối thiểu:</span>
              <Input
                placeholder="Số tiền..."
                style={{ width: 105 }}
                value={minWin}
                onChange={e => setMinWin(e.target.value)}
                onPressEnter={handleMinFilterApply}
                onBlur={handleMinFilterApply}
                allowClear
              />
            </Space>

            <Space size="small">
              <span style={{ fontWeight: 600, fontSize: 13, color: '#1f1f1f' }}>Lọc kết quả:</span>
              <Radio.Group
                value={resultFilter}
                onChange={e => handleResultFilterChange(e.target.value)}
                buttonStyle="solid"
                size="middle"
              >
                <Radio.Button value="all">
                  Tất cả
                </Radio.Button>
                <Radio.Button
                  value="win"
                  style={resultFilter === 'win' ? { backgroundColor: '#52c41a', borderColor: '#52c41a', color: '#fff' } : { color: '#52c41a', fontWeight: 600 }}
                >
                  🏆 Thắng
                </Radio.Button>
                <Radio.Button
                  value="lose"
                  style={resultFilter === 'lose' ? { backgroundColor: '#ff4d4f', borderColor: '#ff4d4f', color: '#fff' } : { color: '#ff4d4f', fontWeight: 600 }}
                >
                  ❌ Thua
                </Radio.Button>
                <Radio.Button
                  value="pending"
                  style={resultFilter === 'pending' ? { backgroundColor: '#fa8c16', borderColor: '#fa8c16', color: '#fff' } : { color: '#fa8c16', fontWeight: 600 }}
                >
                  ⏳ Chưa có KQ
                </Radio.Button>
                <Radio.Button
                  value="cancelled"
                  style={resultFilter === 'cancelled' ? { backgroundColor: '#8c8c8c', borderColor: '#8c8c8c', color: '#fff' } : { color: '#8c8c8c' }}
                >
                  🚫 Đã huỷ
                </Radio.Button>
              </Radio.Group>
            </Space>

            <Space size="small">
              <span style={{ fontWeight: 600, fontSize: 13, color: '#1f1f1f' }}>Loại game:</span>
              <Select
                showSearch
                allowClear
                placeholder="Tất cả loại game"
                style={{ minWidth: 185 }}
                value={gameTypeFilter === 'all' ? undefined : gameTypeFilter}
                onChange={handleGameTypeFilterChange}
                filterOption={(input, option) =>
                  (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
                }
                options={[
                  { label: 'Tất cả loại game', value: 'all' },
                  { label: 'KENO', value: 'keno' },
                  { label: 'BAO KENO', value: 'bao_keno' },
                  { label: 'KENO CL/LN', value: 'clln_keno' },
                  { label: 'POWER 6/55', value: 'power_655' },
                  { label: 'MEGA 6/45', value: 'mega_645' },
                  { label: 'MAX 3D / 3D+ / 3D Pro', value: 'max_3d' },
                  { label: 'MAX 4D', value: 'max_4d' },
                  { label: 'LOTTO 5/35', value: 'lotto_535' },
                  { label: 'LOTTO 5/70', value: 'lotto_570' },
                  { label: 'BINGO 18', value: 'bingo18' },
                  { label: 'ĐIỆN TOÁN 6x36', value: 'dientoan_636' },
                  { label: 'BAO 6x36', value: 'bao_636' },
                  { label: 'THẦN TÀI 4', value: 'than_tai_4' },
                  { label: 'ĐIỆN TOÁN 1*2*3', value: 'dientoan_123' },
                  { label: 'LÔ TÔ 2, 3, 5', value: 'loto_235' },
                  { label: 'LÔ TÔ 2, 3, 4 CẶP', value: 'loto_cap' },
                  { label: 'TRƯỢT LÔ TÔ (4-8-10)', value: 'truot_loto' },
                  { label: 'BAO LÔ TÔ 2 SỐ', value: 'bao_loto_2' },
                  { label: 'Xổ số Miền Bắc (MB / Lô đề MB)', value: 'MB' },
                  { label: 'Xổ số Miền Trung (MT / Lô đề MT)', value: 'MT' },
                  { label: 'Xổ số Miền Nam (MN / Lô đề MN)', value: 'MN' },
                ]}
              />
            </Space>

            <Space size="small">
              <span style={{ fontWeight: 600, fontSize: 13, color: '#1f1f1f' }}>Tỉnh/Đài:</span>
              <Select
                showSearch
                allowClear
                placeholder="Chọn Tỉnh/Đài..."
                style={{ minWidth: 170 }}
                value={provinceFilter === 'all' ? undefined : provinceFilter}
                onChange={handleProvinceFilterChange}
                options={[
                  { label: 'Tất cả Tỉnh/Đài', value: 'all' },
                  ...provinceOptions
                ]}
                filterOption={(input, option) =>
                  (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                }
              />
            </Space>

            {(resultFilter !== 'all' || provinceFilter !== 'all' || gameTypeFilter !== 'all' || minBet || minWin || searchText || dateRange || playTypeFilter || orderIdFilter || numberFilter || drawCodeFilter) && (
              <Button
                icon={<ReloadOutlined />}
                onClick={handleResetFilters}
                style={{ color: '#ff4d4f', borderColor: '#ff4d4f' }}
              >
                Xoá bộ lọc
              </Button>
            )}
          </div>

          {/* Hàng 1b: Tìm kiếm chi tiết (Loại cược, Mã vé cược, Dãy số, Kỳ quay) */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            <Space size="small">
              <span style={{ fontSize: 13, fontWeight: 600, color: '#1f1f1f' }}>Loại cược:</span>
              <AutoComplete
                style={{ width: 190 }}
                value={playTypeFilter}
                options={playTypeOptions}
                placeholder="VD: Đề giải 8, Lô 4 số..."
                filterOption={(inputValue, option) =>
                  (option?.value ?? '').toString().toLowerCase().includes((inputValue || '').toLowerCase())
                }
                onChange={(val) => {
                  const next = val || '';
                  setPlayTypeFilter(next);
                  if (!next) applyOrderFilters({ playType: '' });
                }}
                onSelect={(val) => {
                  const next = val || '';
                  setPlayTypeFilter(next);
                  applyOrderFilters({ playType: next });
                }}
                onClear={() => {
                  setPlayTypeFilter('');
                  applyOrderFilters({ playType: '' });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    applyOrderFilters();
                  }
                }}
                allowClear
              />
            </Space>

            <Space size="small">
              <span style={{ fontSize: 13, fontWeight: 600, color: '#1f1f1f' }}>Mã vé cược:</span>
              <Input
                placeholder="VD: a_0005249..."
                style={{ width: 150 }}
                value={orderIdFilter}
                onChange={e => {
                  const v = e.target.value || '';
                  setOrderIdFilter(v);
                  if (!v) applyOrderFilters({ orderId: '' });
                }}
                onPressEnter={() => applyOrderFilters()}
                allowClear
              />
            </Space>

            <Space size="small">
              <span style={{ fontSize: 13, fontWeight: 600, color: '#1f1f1f' }}>Dãy số:</span>
              <Input
                placeholder="VD: 0005, 07..."
                style={{ width: 145 }}
                value={numberFilter}
                onChange={e => {
                  const v = e.target.value || '';
                  setNumberFilter(v);
                  if (!v) applyOrderFilters({ number: '' });
                }}
                onPressEnter={() => applyOrderFilters()}
                allowClear
              />
            </Space>

            <Space size="small">
              <span style={{ fontSize: 13, fontWeight: 600, color: '#1f1f1f' }}>Kỳ quay:</span>
              <Input
                placeholder="VD: #1663..."
                style={{ width: 130 }}
                value={drawCodeFilter}
                onChange={e => {
                  const v = e.target.value || '';
                  setDrawCodeFilter(v);
                  if (!v) applyOrderFilters({ drawCode: '' });
                }}
                onPressEnter={() => applyOrderFilters()}
                allowClear
              />
            </Space>

            <Button
              type="primary"
              icon={<FilterOutlined />}
              onClick={() => applyOrderFilters()}
            >
              Lọc chi tiết
            </Button>
          </div>

          {/* Hàng 2: Thời gian & Tiện ích xuất dữ liệu, Check đối nghịch */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            <Space size="small">
              <span style={{ fontSize: 13, color: '#555' }}>Ngày đặt:</span>
              <DatePicker.RangePicker
                style={{ width: 260 }}
                value={dateRange}
                onChange={(dates) => {
                  setDateRange(dates as any);
                  setCurrentPage(1);
                  fetchOrders(1, pageSize, searchText, dates as any, resultFilter, provinceFilter, minBet, minWin, playTypeFilter, orderIdFilter, numberFilter, drawCodeFilter, gameTypeFilter);
                  fetchSummary(dates as any);
                  if (searchText.trim()) {
                    fetchUserSummary(searchText, dates as any, resultFilter, provinceFilter, minBet, minWin, playTypeFilter, orderIdFilter, numberFilter, drawCodeFilter, gameTypeFilter);
                  }
                }}
                format="DD/MM/YYYY"
                placeholder={['Từ ngày', 'Đến ngày']}
                allowClear
                presets={[
                  { label: 'Hôm nay', value: [dayjs().startOf('day'), dayjs().endOf('day')] },
                  { label: 'Hôm qua', value: [dayjs().subtract(1, 'day').startOf('day'), dayjs().subtract(1, 'day').endOf('day')] },
                  { label: '7 ngày qua', value: [dayjs().subtract(7, 'day').startOf('day'), dayjs().endOf('day')] },
                  { label: '30 ngày qua', value: [dayjs().subtract(30, 'day').startOf('day'), dayjs().endOf('day')] },
                  { label: 'Tháng này', value: [dayjs().startOf('month'), dayjs().endOf('month')] },
                ]}
              />
            </Space>

            <Button
              type="primary"
              icon={<DownloadOutlined />}
              style={{ backgroundColor: '#52c41a' }}
              onClick={handleExportExcel}
              loading={loading}
            >
              Xuất dữ liệu
            </Button>

            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Input
                placeholder="Nhập tên KH để check đối nghịch..."
                value={arbitrageUsername}
                onChange={e => setArbitrageUsername(e.target.value)}
                style={{ width: 230 }}
                allowClear
              />
              <Button
                type="primary"
                danger
                icon={<WarningOutlined />}
                onClick={handleCheckArbitrage}
              >
                Check đối nghịch
              </Button>
            </div>
          </div>
        </div>

        {searchedKeyword && (
          <div style={{ marginBottom: 16 }}>
            <Card
              bordered={false}
              style={{
                borderRadius: 8,
                background: '#f8fafc',
                border: '1px solid #91caff',
                boxShadow: '0 2px 8px rgba(24, 144, 255, 0.08)'
              }}
              bodyStyle={{ padding: '14px 18px' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#0958d9' }}>
                    👤 Thống kê cược của khách:
                  </span>
                  <Tag color="blue" style={{ fontSize: 14, fontWeight: 700, padding: '2px 10px', borderRadius: 4 }}>
                    {searchedKeyword}
                  </Tag>
                  {userSummaryData && (
                    <span style={{ fontSize: 13, color: '#64748b' }}>
                      (Thắng: <strong style={{ color: '#52c41a' }}>{userSummaryData.winCount}</strong> | Thua: <strong style={{ color: '#ff4d4f' }}>{userSummaryData.loseCount}</strong> | Chờ KQ: <strong style={{ color: '#fa8c16' }}>{userSummaryData.pendingCount}</strong>)
                    </span>
                  )}
                </div>
                <Button
                  type="link"
                  size="small"
                  danger
                  onClick={() => {
                    setSearchText('');
                    setSearchedKeyword('');
                    setUserSummaryData(null);
                    setCurrentPage(1);
                    fetchOrders(1, pageSize, '', dateRange, resultFilter, provinceFilter, minBet, minWin, playTypeFilter, orderIdFilter, numberFilter, drawCodeFilter);
                  }}
                >
                  Xóa tìm kiếm (Xem tất cả)
                </Button>
              </div>

              <Row gutter={16}>
                <Col span={6}>
                  <Card bordered={false} style={{ background: '#fff', borderRadius: 6, boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}>
                    <Statistic
                      title={<span style={{ fontWeight: 600, color: '#475569' }}>Số vé bán ra</span>}
                      value={userSummaryData ? userSummaryData.totalTickets : (loadingUserSummary ? '...' : 0)}
                      valueStyle={{ color: '#1890ff', fontWeight: 700 }}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card bordered={false} style={{ background: '#fff', borderRadius: 6, boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}>
                    <Statistic
                      title={<span style={{ fontWeight: 600, color: '#475569' }}>Tổng cược</span>}
                      value={userSummaryData ? userSummaryData.totalSales : 0}
                      suffix="đ"
                      valueStyle={{ color: '#3f8600', fontWeight: 700 }}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card bordered={false} style={{ background: '#fff', borderRadius: 6, boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}>
                    <Statistic
                      title={<span style={{ fontWeight: 600, color: '#475569' }}>Tổng thắng</span>}
                      value={userSummaryData ? userSummaryData.totalPrize : 0}
                      suffix="đ"
                      valueStyle={{ color: '#cf1322', fontWeight: 700 }}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card bordered={false} style={{ background: '#fff', borderRadius: 6, boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}>
                    <Statistic
                      title={<span style={{ fontWeight: 600, color: '#475569' }}>Lợi nhuận</span>}
                      value={userSummaryData ? userSummaryData.totalLoss : 0}
                      suffix="đ"
                      valueStyle={{
                        color: (userSummaryData?.totalLoss ?? 0) >= 0 ? '#d48806' : '#cf1322',
                        fontWeight: 700
                      }}
                    />
                  </Card>
                </Col>
              </Row>
            </Card>
          </div>
        )}

        <Table
          scroll={{ x: 'max-content' }}
          columns={columns}
          dataSource={isServerPaginated ? orders : filteredOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize)}
          rowKey="_id"
          loading={loading}
          pagination={{
            current: currentPage,
            pageSize: pageSize,
            total: isServerPaginated ? totalOrders : filteredOrders.length,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50', '100'],
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
              if (isServerPaginated) {
                fetchOrders(page, size, searchText, dateRange, resultFilter, provinceFilter, minBet, minWin, playTypeFilter, orderIdFilter, numberFilter, drawCodeFilter, gameTypeFilter);
              }
            },
            showTotal: (totalCount, range) => (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500 }}>
                <span>Tổng số vé: <strong style={{ color: '#1677ff', fontSize: 14 }}>{totalCount}</strong></span>
                <span style={{ color: '#888' }}>(Hiển thị {range[0]}-{range[1]})</span>
              </div>
            ),
          }}
        />
      </div>

      <Modal
        title={`Tải hình ảnh vé - ${selectedOrder?.orderId}`}
        open={uploadModalVisible}
        onOk={handleUpload}
        onCancel={() => {
          if (uploading) return;
          setUploadModalVisible(false);
        }}
        confirmLoading={uploading}
        footer={[
          <Button key="cancel" onClick={() => setUploadModalVisible(false)} disabled={uploading}>Huỷ</Button>,
          <Button key="submit" type="primary" onClick={handleUpload} loading={uploading} disabled={uploading}>Xác nhận & Tải lên</Button>
        ]}
      >
        <Upload
          fileList={fileList}
          onChange={({ fileList: newFileList }) => setFileList(newFileList)}
          beforeUpload={() => false}
          listType="picture"
          maxCount={1}
        >
          <Button icon={<UploadOutlined />}>Chọn ảnh vé từ thiết bị</Button>
        </Upload>

        <Divider plain>Hoặc</Divider>

        <Input
          placeholder="Nhập đường link (URL) ảnh vé..."
          value={ticketLink}
          onChange={e => setTicketLink(e.target.value)}
        />
      </Modal>

      <Modal
        title={`Chi tiết Kết quả - Đơn ${selectedResultOrder?.orderId}`}
        open={resultModalVisible}
        onCancel={() => setResultModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setResultModalVisible(false)}>Đóng</Button>
        ]}
      >
        {selectedResultOrder && (
          <div style={{ fontSize: '16px', lineHeight: '2.0' }}>
            <div><strong>Khách hàng:</strong> {selectedResultOrder.user?.name} - {selectedResultOrder.user?.phone}</div>
            <div><strong>Trạng thái:</strong> {selectedResultOrder.isWinner ? (
              <span style={{ color: 'green', fontWeight: 'bold' }}>Thắng</span>
            ) : (
              <span style={{ color: 'red', fontWeight: 'bold' }}>Thua</span>
            )}</div>
            {selectedResultOrder.isWinner && (
              <div><strong>Tổng tiền trúng:</strong> <span style={{ color: 'green', fontWeight: 'bold', fontSize: '18px' }}>{selectedResultOrder.prizeAmount?.toLocaleString('vi-VN')} đ</span></div>
            )}
            <div><strong>Kết quả kỳ quay:</strong></div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
              {selectedResultOrder.winningNumbers?.map((n: string, i: number) => (
                <Tag key={i} color="gold" style={{ fontSize: '14px', padding: '4px 8px' }}>{n}</Tag>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        title="Kết quả Check Đối Nghịch (Xả Kèo)"
        open={arbitrageModalVisible}
        onCancel={() => setArbitrageModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setArbitrageModalVisible(false)}>Đóng</Button>
        ]}
        width={900}
      >
        {arbitrageResults.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '20px', color: 'green', fontSize: '16px' }}>
            <CheckCircleOutlined style={{ fontSize: '32px', marginBottom: '10px' }} /><br />
            Không tìm thấy dữ liệu đối nghịch.
          </div>
        ) : (
          <div style={{ maxHeight: '70vh', overflowY: 'auto' }}>
            <Typography.Paragraph type="danger">
              Tìm thấy {arbitrageResults.length} nhóm cược khớp điều kiện!
            </Typography.Paragraph>
            {arbitrageResults.map((res, index) => (
              <Card key={index} size="small" style={{ marginBottom: 10, borderColor: '#ffa39e', backgroundColor: '#fff1f0' }}>
                <div style={{ fontWeight: 'bold', fontSize: '15px' }}>
                  [{res.province}] - {res.draw}
                </div>
                <div>Loại cược: <Tag color="red">{res.playType}</Tag></div>
                <div style={{ marginTop: 8 }}>
                  <strong>Chi tiết vé cược trong nhóm:</strong>
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {res.orders.map((o: any, i: number) => (
                      <div key={i} style={{ padding: 8, backgroundColor: '#fff', border: '1px solid #d9d9d9', borderRadius: 4 }}>
                        <div><strong>Khách:</strong> {o.user?.name} - {o.user?.phone}</div>
                        <div><strong>Mã đơn:</strong> {o.orderId} | <strong>Trạng thái:</strong> {o.status === 'pending' ? 'Chờ KQ' : o.status === 'completed' ? 'Đã có KQ' : o.status}</div>
                        <div><strong>Ngày đặt:</strong> {new Date(o.createdAt).toLocaleString('vi-VN')}</div>
                        <div><strong>IP:</strong> {o.ip || o.ipAddress || 'N/A'} | <strong>Thiết bị:</strong> {o.loginDevice || 'N/A'}</div>
                        <div>
                          <strong>Dãy số:</strong>{' '}
                          <span style={{ color: 'blue', wordBreak: 'break-all' }}>
                            {o.items && o.items.length > 0
                              ? o.items.map((it: any) => it.numbers.join(', ')).join(' | ')
                              : o.numbers ? o.numbers.join(', ') : 'N/A'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </Modal>

      <Modal
        title={`Chi tiết Vé - ${selectedTicketOrder?.orderId}`}
        open={ticketModalVisible}
        onCancel={() => setTicketModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setTicketModalVisible(false)}>Đóng</Button>
        ]}
        width={600}
      >
        {selectedTicketOrder && (
          <div style={{ fontSize: '15px', lineHeight: '2.0' }}>
            <p><strong>Khách hàng:</strong> {selectedTicketOrder.user?.name} - {selectedTicketOrder.user?.phone}</p>
            <p><strong>Ngày đặt:</strong> {new Date(selectedTicketOrder.createdAt).toLocaleString('vi-VN')}</p>
            <p><strong>Tỉnh/Đài:</strong> {selectedTicketOrder.provinceName || selectedTicketOrder.gameType?.toUpperCase()}</p>
            {(() => {
              const { displayCode, displayDate } = getOrderDrawInfo(selectedTicketOrder, drawMap);
              if (displayCode || displayDate) {
                return (
                  <p>
                    <strong>Kỳ quay:</strong>{' '}
                    {displayCode && <strong style={{ color: '#dc2626', marginRight: 8 }}>{displayCode}</strong>}
                    {displayDate && <span style={{ color: '#64748b' }}>({displayDate})</span>}
                  </p>
                );
              }
              return null;
            })()}
            <p><strong>Loại cược:</strong> <Tag color="geekblue">{selectedTicketOrder.playType || 'Vé cơ bản'}</Tag></p>
            <p><strong>Số tiền cược:</strong> <strong style={{ color: 'red' }}>{selectedTicketOrder.totalCost?.toLocaleString('vi-VN')} đ</strong></p>
            {selectedTicketOrder.adminNote && (
              <div style={{ margin: '8px 0', padding: '8px 12px', background: '#fffbe6', border: '1px solid #ffe58f', borderRadius: 6 }}>
                <strong>Ghi chú / Lý do điều chỉnh:</strong> <span style={{ color: '#d48806', fontWeight: 600 }}>{selectedTicketOrder.adminNote}</span>
              </div>
            )}
            <div><strong>Chi tiết các dãy số ({selectedTicketOrder.items?.length || 1} dãy):</strong></div>
            {(() => {
              const wNumbers = getOrderWinningNumbers(selectedTicketOrder, drawMap);
              const winningSpecial = getOrderWinningSpecialNumber(selectedTicketOrder, wNumbers, drawMap);
              const isOrderWon = selectedTicketOrder.isWinner === true || (selectedTicketOrder.prizeAmount != null && Number(selectedTicketOrder.prizeAmount) > 0);
              const renderModalSpecialTag = (sNum: string, sIdx: number) => {
                const isSpWin = wNumbers.length > 0 && isSpecialNumberMatchCMS(sNum, winningSpecial);
                return (
                  <Tag
                    key={`sp-${sIdx}`}
                    style={{
                      borderRadius: 12,
                      padding: isSpWin ? '2px 9px' : '0 8px',
                      fontSize: isSpWin ? '14px' : '13px',
                      fontWeight: 700,
                      backgroundColor: isSpWin ? '#cf1322' : '#fff7e6',
                      color: isSpWin ? '#fff' : '#d46b08',
                      border: isSpWin ? '2px solid #fadb14' : '1px solid #ffd591',
                    }}
                    title={isSpWin ? 'Số đặc biệt (TRÚNG)' : 'Số đặc biệt'}
                  >
                    ĐB: {String(sNum).trim().padStart(2, '0')}
                  </Tag>
                );
              };

              return (
                <div style={{ padding: 12, backgroundColor: '#f9f9f9', borderRadius: 8, marginTop: 8, maxHeight: '450px', overflowY: 'auto' }}>
                  {selectedTicketOrder.items && selectedTicketOrder.items.length > 0 ? (
                    selectedTicketOrder.items.map((item: any, idx: number) => {
                      const isWinningItem = checkItemIsWinningCMS(item, selectedTicketOrder, wNumbers);
                      const itemNumbers = Array.isArray(item.numbers)
                        ? item.numbers.flatMap((n: any) => String(n).trim().split(/\s+/)).filter(Boolean)
                        : [];
                      const itemSpecialNumbers: string[] = Array.isArray(item.specialNumbers)
                        ? item.specialNumbers.map((s: any) => String(s).trim()).filter(Boolean)
                        : [];

                      return (
                        <div
                          key={idx}
                          style={{
                            marginBottom: 12,
                            paddingBottom: 12,
                            borderBottom: '1px solid #eee',
                            ...(isWinningItem ? {
                              backgroundColor: '#fff1f0',
                              border: '1px solid #ffccc7',
                              borderRadius: 8,
                              padding: 10,
                            } : {})
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <strong style={{ color: isWinningItem ? '#cf1322' : '#333' }}>
                                Dãy {item.id || String.fromCharCode(65 + idx)}:
                              </strong>
                              {isWinningItem && (
                                <Tag color="error" style={{ fontWeight: 'bold' }}>TRÚNG</Tag>
                              )}
                            </div>
                            {isWinningItem && (
                              <span style={{ color: '#cf1322', fontWeight: 600, fontSize: 13 }}>
                                (Dãy trúng thưởng)
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 6 }}>
                            {itemNumbers.map((n: string, i: number) => {
                              const isWinNum = isNumberMatchCMS(n, selectedTicketOrder.gameType, wNumbers, item?.playType || selectedTicketOrder.playType, itemNumbers, i);
                              return (
                                <Tag
                                  key={i}
                                  color={isWinNum ? 'error' : 'blue'}
                                  style={{
                                    fontWeight: isWinNum ? 'bold' : 'normal',
                                    fontSize: isWinNum ? '14px' : '13px',
                                    padding: isWinNum ? '2px 8px' : '0 7px',
                                    backgroundColor: isWinNum ? '#ff4d4f' : undefined,
                                    color: isWinNum ? '#fff' : undefined,
                                    borderColor: isWinNum ? '#ff4d4f' : undefined,
                                  }}
                                >
                                  {n}
                                </Tag>
                              );
                            })}
                            {itemSpecialNumbers.length > 0 && (
                              <>
                                <span style={{ color: '#cbd5e1', marginInline: 2 }}>|</span>
                                {itemSpecialNumbers.map((s, sIdx) => renderModalSpecialTag(s, sIdx))}
                              </>
                            )}
                          </div>

                          <div style={{ fontSize: '13px', color: isWinningItem ? '#cf1322' : '#666', marginTop: 6, fontWeight: isWinningItem ? 600 : 'normal' }}>
                            Cược: {(() => {
                              const vietlottGames = ['keno', 'bao_keno', 'clln_keno', 'power', 'mega', 'max_3d', 'max_3d_pro', 'max_3d_plus', 'max_4d', 'bingo18', 'lotto', 'lotto_535', 'lotto_570'];
                              const isVietlott = vietlottGames.some(vg => (selectedTicketOrder.gameType || '').toLowerCase().includes(vg));
                              if (isVietlott) {
                                return `${item.cost?.toLocaleString('vi-VN')} đ`;
                              }
                              return item.baseCost !== undefined ? `${item.baseCost.toLocaleString('vi-VN')} đ/con (Tổng nhánh: ${item.cost?.toLocaleString('vi-VN')} đ)` : `${item.cost?.toLocaleString('vi-VN')} đ`;
                            })()}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
                      {(Array.isArray(selectedTicketOrder.numbers) ? selectedTicketOrder.numbers.flatMap((n: any) => String(n).trim().split(/\s+/)).filter(Boolean) : []).map((n: string, i: number, arr: string[]) => {
                        const isWinNum = isNumberMatchCMS(n, selectedTicketOrder.gameType, wNumbers, selectedTicketOrder.playType, arr, i);
                        return (
                          <Tag
                            key={i}
                            color={isWinNum ? 'error' : 'blue'}
                            style={{
                              fontWeight: isWinNum ? 'bold' : 'normal',
                              fontSize: isWinNum ? '14px' : '13px',
                              padding: isWinNum ? '2px 8px' : '0 7px',
                              backgroundColor: isWinNum ? '#ff4d4f' : undefined,
                              color: isWinNum ? '#fff' : undefined,
                              borderColor: isWinNum ? '#ff4d4f' : undefined,
                            }}
                          >
                            {n}
                          </Tag>
                        );
                      })}
                      {Array.isArray(selectedTicketOrder.specialNumbers) && selectedTicketOrder.specialNumbers.length > 0 && (
                        <>
                          <span style={{ color: '#cbd5e1', marginInline: 2 }}>|</span>
                          {selectedTicketOrder.specialNumbers.map((s: any, sIdx: number) => renderModalSpecialTag(String(s).trim(), sIdx))}
                        </>
                      )}
                      {isOrderWon && <Tag color="error" style={{ fontWeight: 'bold' }}>TRÚNG</Tag>}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </Modal>

      {/* Modal Sửa Tiền Thắng & Trạng Thái (Tài Khoản Master) */}
      <Modal
        title={
          <Space>
            <EditOutlined style={{ color: '#ff4d4f' }} />
            <span style={{ color: '#cf1322', fontWeight: 600 }}>Sửa Tiền Thắng & Kết Quả (TK Master)</span>
          </Space>
        }
        open={editResultModalVisible}
        onCancel={() => {
          if (!submittingEdit) {
            setEditResultModalVisible(false);
            setEditingOrder(null);
          }
        }}
        footer={[
          <Button key="cancel" onClick={() => setEditResultModalVisible(false)} disabled={submittingEdit}>
            Hủy
          </Button>,
          <Button
            key="submit"
            type="primary"
            danger={(() => {
              const oldWon = (editingOrder?.isWinner && editingOrder?.status === 'completed') ? (editingOrder?.prizeAmount || 0) : 0;
              const newWon = editResultStatus === 'win' ? (Number(editPrizeAmount) || 0) : 0;
              return newWon < oldWon;
            })()}
            loading={submittingEdit}
            disabled={submittingEdit}
            onClick={handleSubmitEditResult}
          >
            Lưu thay đổi & Báo cáo Lịch sử hoạt động
          </Button>
        ]}
        width={650}
        destroyOnClose
      >
        {editingOrder && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Thông tin vé cược */}
            <Card size="small" style={{ backgroundColor: '#fafafa' }}>
              <Row gutter={[16, 8]}>
                <Col span={12}>
                  <strong>Mã vé:</strong> <Tag color="blue">{editingOrder.orderId}</Tag>
                </Col>
                <Col span={12}>
                  <strong>Khách hàng:</strong> <Text strong>{editingOrder.user?.name || '-'}</Text> ({editingOrder.user?.phone || '-'})
                </Col>
                <Col span={12}>
                  <strong>Đài/Kỳ:</strong> {getOrderProvinceName(editingOrder)} ({editingOrder.playType || editingOrder.gameType})
                </Col>
                <Col span={12}>
                  <strong>Tiền cược:</strong> <Text strong type="danger">{editingOrder.totalCost?.toLocaleString('vi-VN')} đ</Text>
                </Col>
                <Col span={12}>
                  <strong>KQ Hiện tại:</strong>{' '}
                  {editingOrder.status === 'cancelled' ? (
                    <Tag>Đã huỷ</Tag>
                  ) : editingOrder.status === 'pending' ? (
                    <Tag color="orange">Chờ KQ</Tag>
                  ) : editingOrder.isWinner ? (
                    <Tag color="green">Thắng</Tag>
                  ) : (
                    <Tag color="red">Thua</Tag>
                  )}
                </Col>
                <Col span={12}>
                  <strong>Tiền thắng hiện tại:</strong>{' '}
                  <Text strong style={{ color: editingOrder.isWinner ? '#52c41a' : 'gray' }}>
                    {editingOrder.isWinner && editingOrder.prizeAmount ? `${editingOrder.prizeAmount.toLocaleString('vi-VN')} đ` : '0 đ'}
                  </Text>
                </Col>
              </Row>
            </Card>

            {/* Trạng thái mới */}
            <div>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>1. Trạng thái kết quả mới:</div>
              <Radio.Group
                value={editResultStatus}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditResultStatus(val);
                  if (val === 'lose' || val === 'pending' || val === 'cancelled') {
                    setEditPrizeAmount(0);
                  } else if (val === 'win' && (!editPrizeAmount || editPrizeAmount <= 0)) {
                    setEditPrizeAmount(editingOrder.prizeAmount || 0);
                  }
                }}
                buttonStyle="solid"
                style={{ width: '100%', display: 'flex' }}
              >
                <Radio.Button value="win" style={{ flex: 1, textAlign: 'center' }}>
                  <span style={{ color: '#52c41a', fontWeight: 'bold' }}>✓ Thắng</span>
                </Radio.Button>
                <Radio.Button value="lose" style={{ flex: 1, textAlign: 'center' }}>
                  <span style={{ color: '#ff4d4f', fontWeight: 'bold' }}>✕ Thua</span>
                </Radio.Button>
                <Radio.Button value="pending" style={{ flex: 1, textAlign: 'center' }}>
                  <span style={{ color: '#fa8c16' }}>⏳ Chờ KQ</span>
                </Radio.Button>
                <Radio.Button value="cancelled" style={{ flex: 1, textAlign: 'center' }}>
                  <span style={{ color: '#888' }}>🚫 Đã huỷ</span>
                </Radio.Button>
              </Radio.Group>
            </div>

            {/* Tiền thắng mới */}
            {editResultStatus === 'win' && (
              <div>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>
                  2. Tiền thắng mới (VNĐ): <span style={{ color: 'red' }}>*</span>
                </div>
                <InputNumber
                  style={{ width: '100%' }}
                  size="large"
                  min={0}
                  step={1000}
                  value={editPrizeAmount}
                  onChange={(val) => setEditPrizeAmount(Number(val) || 0)}
                  formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' đ'}
                  parser={(value) => Number(value?.replace(/đ|\s|,/g, '') || 0)}
                  placeholder="Nhập số tiền thắng thực tế..."
                />
              </div>
            )}

            {/* Tính toán biến động số dư */}
            {(() => {
              const oldWon = (editingOrder.isWinner && editingOrder.status === 'completed') ? (editingOrder.prizeAmount || 0) : 0;
              const newWon = editResultStatus === 'win' ? (Number(editPrizeAmount) || 0) : 0;
              const delta = newWon - oldWon;

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {delta > 0 && (
                    <Alert
                      type="success"
                      showIcon
                      message={
                        <span>
                          <strong>Dự kiến:</strong> Khách hàng sẽ được <strong>CỘNG THÊM +{delta.toLocaleString('vi-VN')} đ</strong> vào số dư tài khoản.
                        </span>
                      }
                    />
                  )}
                  {delta < 0 && (
                    <Alert
                      type="warning"
                      showIcon
                      message={
                        <span>
                          <strong>Cảnh báo:</strong> Khách hàng sẽ bị <strong>TRỪ THU HỒI {delta.toLocaleString('vi-VN')} đ</strong> khỏi số dư tài khoản.
                        </span>
                      }
                    />
                  )}
                  {delta === 0 && (
                    <Alert
                      type="info"
                      showIcon
                      message="Số dư tài khoản khách hàng sẽ không thay đổi (chênh lệch = 0 đ)."
                    />
                  )}

                  {delta !== 0 && (
                    <Checkbox
                      checked={editAdjustBalance}
                      onChange={(e) => setEditAdjustBalance(e.target.checked)}
                      style={{ marginTop: 4 }}
                    >
                      <strong>Tự động điều chỉnh số dư của người chơi</strong> ({delta > 0 ? `Cộng +${delta.toLocaleString('vi-VN')} đ` : `Trừ ${delta.toLocaleString('vi-VN')} đ`})
                    </Checkbox>
                  )}
                </div>
              );
            })()}

            {/* Lý do / Ghi chú sửa */}
            <div>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>
                3. Ghi chú lý do sửa: <span style={{ color: 'red' }}>*</span>
              </div>
              <Input.TextArea
                rows={3}
                placeholder="Nhập lý do điều chỉnh kết quả (bắt buộc) để báo cáo vào Lịch sử hoạt động (VD: Hệ thống dò nhầm đài xổ, vé trúng giải 8 nhưng trả thiếu, cộng thưởng bổ sung...)"
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
              />
              <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
                ℹ️ Thao tác này sẽ tự động được ghi lại vào <strong>Nhật ký hoạt động (AdminLogs)</strong> kèm thời gian, tên Admin Master và chi tiết các trường thay đổi để đối soát.
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
