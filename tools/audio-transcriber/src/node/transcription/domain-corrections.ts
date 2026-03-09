type CorrectionRule = {
  pattern: RegExp;
  replacement: string;
};

const correctionRules: CorrectionRule[] = [
  { pattern: /\bwhats\b/gi, replacement: "WhatsApp" },
  { pattern: /\bzap\b/gi, replacement: "WhatsApp" },
  { pattern: /\bpix\b/gi, replacement: "Pix" },
  { pattern: /\bcnpj\b/gi, replacement: "CNPJ" },
  { pattern: /\bcpf\b/gi, replacement: "CPF" },
  { pattern: /\bmei\b/gi, replacement: "MEI" },
  { pattern: /\btranferencia\b/gi, replacement: "transferencia" },
  { pattern: /\btrasferencia\b/gi, replacement: "transferencia" },
  { pattern: /\bsald\b/gi, replacement: "saldo" },
  { pattern: /\bsal\b(?=\s+(da|de|do|na|no|em|pra|para|disponivel|atual|conta)\b)/gi, replacement: "saldo" }
];

export function applyDomainCorrections(text: string) {
  return correctionRules.reduce(
    (currentText, rule) => currentText.replace(rule.pattern, rule.replacement),
    text
  );
}
