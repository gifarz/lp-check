import { useState } from 'react';

const SYMBOL_TO_CMC_ID: Record<string, number> = {
  BTC: 1,
  WBTC: 3717,
  CBBTC: 32994,
  ETH: 1027,
  WETH: 2396,
  STETH: 8085,
  WSTETH: 12409,
  USDC: 3408,
  USDT: 825,
  DAI: 4943,
  USDE: 29470,
  SOL: 5426,
  WSOL: 16116,
  BNB: 1839,
  WBNB: 7192,
  ARB: 11841,
  OP: 11840,
  LINK: 1975,
  UNI: 7083,
  AAVE: 7278,
  PEPE: 24478,
  AERO: 29270,
  RAY: 8526,
  JUP: 29210,
  BONK: 23095,
  WIF: 28752,
  MATIC: 28321,
  POL: 28321,
  AVAX: 5805,
  SUI: 20947,
  TON: 11419,
  PENDLE: 9481,
  ENA: 30171,
  CAKE: 7186,
  MKR: 1518,
  CRV: 6538,
  LDO: 8000,
  SHIB: 5994,
  DOGE: 74,
  VIRTUAL: 29420,
  TRUMP: 35336,
  FARTCOIN: 33597,
  ZEREBRO: 33834,
  PUMP: 36507,
  PYUSD: 27772,
  FDUSD: 26081,
};

const FALLBACK_COLORS = [
  '#1B56B8',
  '#0D9488',
  '#4F46E5',
  '#0369A1',
  '#7C3AED',
  '#B45309',
];

function getSymbolColor(sym: string): string {
  let hash = 0;
  for (let i = 0; i < sym.length; i++) {
    hash = (hash * 31 + sym.charCodeAt(i)) % FALLBACK_COLORS.length;
  }
  return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length];
}

export function getCmcLogoUrl(symbol: string, ucid?: number): string | null {
  if (ucid && ucid > 0) {
    return `https://s2.coinmarketcap.com/static/img/coins/64x64/${ucid}.png`;
  }
  const clean = symbol.trim().toUpperCase();
  const id = SYMBOL_TO_CMC_ID[clean];
  if (id) {
    return `https://s2.coinmarketcap.com/static/img/coins/64x64/${id}.png`;
  }
  // Try stripping leading W for wrapped tokens (e.g. WETH -> ETH)
  if (clean.startsWith('W') && SYMBOL_TO_CMC_ID[clean.slice(1)]) {
    return `https://s2.coinmarketcap.com/static/img/coins/64x64/${SYMBOL_TO_CMC_ID[clean.slice(1)]}.png`;
  }
  return null;
}

interface SingleTokenLogoProps {
  symbol: string;
  ucid?: number;
  size: number;
  overlap?: boolean;
}

function SingleTokenLogo({ symbol, ucid, size, overlap }: SingleTokenLogoProps) {
  const [failed, setFailed] = useState(false);
  const url = getCmcLogoUrl(symbol, ucid);

  const style: React.CSSProperties = {
    width: size,
    height: size,
    marginLeft: overlap ? -Math.round(size * 0.28) : 0,
  };

  if (!url || failed) {
    return (
      <span
        style={{
          ...style,
          background: getSymbolColor(symbol),
          fontSize: Math.max(9, Math.round(size * 0.38)),
        }}
        className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white dark:ring-[#1F1F1F]"
        title={symbol}
      >
        {symbol.slice(0, 2).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      src={url}
      alt={`${symbol} logo`}
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
      style={style}
      className="inline-block shrink-0 rounded-full bg-white object-cover ring-2 ring-white dark:bg-[#272727] dark:ring-[#1F1F1F]"
    />
  );
}

interface TokenPairIconsProps {
  baseSymbol: string;
  quoteSymbol: string;
  baseUcid?: number;
  quoteUcid?: number;
  size?: number;
}

export function TokenPairIcons({
  baseSymbol,
  quoteSymbol,
  baseUcid,
  quoteUcid,
  size = 24,
}: TokenPairIconsProps) {
  return (
    <span className="inline-flex shrink-0 items-center" aria-hidden="true">
      <SingleTokenLogo symbol={baseSymbol} ucid={baseUcid} size={size} />
      <SingleTokenLogo symbol={quoteSymbol} ucid={quoteUcid} size={size} overlap />
    </span>
  );
}
