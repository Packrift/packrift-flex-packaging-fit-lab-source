const FIELD_IDS = [
  "itemLength",
  "itemWidth",
  "itemHeight",
  "itemWeight",
  "orderQty",
  "productBehavior",
  "damageSensitivity",
  "stackingEfficiency",
  "currentType",
  "currentLength",
  "currentWidth",
  "currentHeight",
  "currentTare",
  "currentMaterial",
  "currentVoidCost",
  "currentPackSeconds",
  "monthlyOrders",
  "dimDivisor",
  "ratePerLb",
  "laborRate",
  "currentDamageRate",
  "damageCost"
];

const SCENARIOS = {
  softGoods: {
    itemLength: 13,
    itemWidth: 10,
    itemHeight: 2.2,
    itemWeight: 1.1,
    orderQty: 1,
    productBehavior: "flexible",
    damageSensitivity: "low",
    stackingEfficiency: 86,
    currentType: "carton",
    currentLength: 16,
    currentWidth: 12,
    currentHeight: 6,
    currentTare: 0.42,
    currentMaterial: 0.92,
    currentVoidCost: 0.22,
    currentPackSeconds: 72,
    monthlyOrders: 1200,
    dimDivisor: 139,
    ratePerLb: 0.72,
    laborRate: 19,
    currentDamageRate: 0.9,
    damageCost: 24
  },
  fragileParts: {
    itemLength: 9,
    itemWidth: 7,
    itemHeight: 4,
    itemWeight: 2.4,
    orderQty: 2,
    productBehavior: "rigid",
    damageSensitivity: "high",
    stackingEfficiency: 70,
    currentType: "carton",
    currentLength: 14,
    currentWidth: 10,
    currentHeight: 10,
    currentTare: 0.58,
    currentMaterial: 1.18,
    currentVoidCost: 0.42,
    currentPackSeconds: 96,
    monthlyOrders: 460,
    dimDivisor: 139,
    ratePerLb: 0.84,
    laborRate: 21,
    currentDamageRate: 2.2,
    damageCost: 45
  },
  bulkCartons: {
    itemLength: 18,
    itemWidth: 12,
    itemHeight: 4,
    itemWeight: 5.8,
    orderQty: 6,
    productBehavior: "semi",
    damageSensitivity: "medium",
    stackingEfficiency: 76,
    currentType: "carton",
    currentLength: 24,
    currentWidth: 18,
    currentHeight: 18,
    currentTare: 1.15,
    currentMaterial: 2.1,
    currentVoidCost: 0.55,
    currentPackSeconds: 135,
    monthlyOrders: 240,
    dimDivisor: 139,
    ratePerLb: 0.68,
    laborRate: 21,
    currentDamageRate: 1.8,
    damageCost: 62
  }
};

const PACKAGE_LABELS = {
  polyMailer: "Poly mailer",
  paddedMailer: "Padded mailer",
  rigidMailer: "Rigid mailer",
  carton: "Corrugated carton",
  multiDepth: "Multi-depth carton",
  cutDown: "Carton cut-down",
  current: "Current package",
  freight: "Freight review"
};

const COLORS = {
  shipping: "#2f6f9f",
  material: "#0f766e",
  labor: "#b7791f",
  damage: "#c2412d",
  current: "#6a7680",
  recommended: "#237a4b",
  grid: "#d8e2df",
  ink: "#172026",
  muted: "#5a6872"
};

let latestResult = null;

document.addEventListener("DOMContentLoaded", () => {
  loadFromUrl();
  FIELD_IDS.forEach((id) => {
    const input = document.getElementById(id);
    if (!input) return;
    input.addEventListener("input", render);
    input.addEventListener("change", render);
  });

  document.querySelectorAll("[data-scenario]").forEach((button) => {
    button.addEventListener("click", () => {
      applyScenario(button.dataset.scenario);
      setStatus(`Loaded ${button.textContent.trim()} scenario.`);
    });
  });

  document.getElementById("copyResult").addEventListener("click", copyResult);
  document.getElementById("shareResult").addEventListener("click", shareResult);
  document.getElementById("downloadCsv").addEventListener("click", downloadCsv);
  document.getElementById("printReport").addEventListener("click", () => window.print());

  render();
});

function readInputs() {
  const input = {
    itemLength: numberValue("itemLength", 12),
    itemWidth: numberValue("itemWidth", 9),
    itemHeight: numberValue("itemHeight", 2),
    itemWeight: numberValue("itemWeight", 1.25),
    orderQty: Math.max(1, Math.round(numberValue("orderQty", 1))),
    productBehavior: stringValue("productBehavior", "flexible"),
    damageSensitivity: stringValue("damageSensitivity", "medium"),
    stackingEfficiency: clamp(numberValue("stackingEfficiency", 82), 45, 100),
    currentType: stringValue("currentType", "carton"),
    currentLength: numberValue("currentLength", 16),
    currentWidth: numberValue("currentWidth", 12),
    currentHeight: numberValue("currentHeight", 6),
    currentTare: numberValue("currentTare", 0.42),
    currentMaterial: numberValue("currentMaterial", 0.92),
    currentVoidCost: numberValue("currentVoidCost", 0.18),
    currentPackSeconds: numberValue("currentPackSeconds", 74),
    monthlyOrders: Math.max(1, Math.round(numberValue("monthlyOrders", 900))),
    dimDivisor: Math.max(1, numberValue("dimDivisor", 139)),
    ratePerLb: numberValue("ratePerLb", 0.74),
    laborRate: numberValue("laborRate", 19),
    currentDamageRate: clamp(numberValue("currentDamageRate", 1.4), 0, 100),
    damageCost: numberValue("damageCost", 28)
  };
  return input;
}

function calculate(input) {
  const item = buildItemProfile(input);
  const current = buildCurrentPackage(input, item);
  const candidates = buildCandidates(input, item).map((candidate) => scorePackage(candidate, input, item));
  const validCandidates = candidates.filter((candidate) => candidate.valid);
  const sorted = candidates.slice().sort((a, b) => {
    if (a.valid !== b.valid) return a.valid ? -1 : 1;
    return a.totalCost - b.totalCost;
  });

  let recommended = validCandidates.sort((a, b) => a.totalCost - b.totalCost)[0] || sorted[0] || current;
  const currentIsEfficient = current.totalCost <= recommended.totalCost * 1.02 &&
    current.utilization >= 0.5 &&
    current.utilization <= 0.92 &&
    current.billableWeight <= current.actualWeight * 1.25;

  if (currentIsEfficient) {
    recommended = {
      ...current,
      id: "current",
      type: "current",
      label: "Keep current package",
      valid: true,
      status: "Current baseline is efficient",
      notes: [
        "The current package is already within the target utilization band.",
        "Changing package type is unlikely to beat the baseline by more than 2%."
      ]
    };
  }

  const annualSavings = (current.totalCost - recommended.totalCost) * input.monthlyOrders * 12;
  const rankedCandidates = [current, ...sorted].map((candidate) => ({
    ...candidate,
    annualImpact: (current.totalCost - candidate.totalCost) * input.monthlyOrders * 12,
    isRecommended: candidate.type === recommended.type && candidate.label === recommended.label
  }));

  return {
    input,
    item,
    current,
    recommended: {
      ...recommended,
      annualSavings
    },
    candidates: rankedCandidates
  };
}

function buildItemProfile(input) {
  const length = Math.max(input.itemLength, input.itemWidth);
  const width = Math.min(input.itemLength, input.itemWidth);
  const height = input.itemHeight;
  const stackFactors = { flexible: 0.28, semi: 0.58, rigid: 0.92 };
  const compression = { flexible: 0.68, semi: 0.84, rigid: 1 };
  const stackFactor = stackFactors[input.productBehavior] || 0.58;
  const stackAdjustment = 100 / input.stackingEfficiency;
  const stackedHeight = height * (1 + Math.max(0, input.orderQty - 1) * stackFactor) * stackAdjustment;
  const rawVolume = input.itemLength * input.itemWidth * input.itemHeight * input.orderQty;
  const occupiedVolume = rawVolume * (compression[input.productBehavior] || 0.84) * stackAdjustment;
  const actualItemWeight = input.itemWeight * input.orderQty;

  return {
    length,
    width,
    height: stackedHeight,
    rawVolume,
    occupiedVolume,
    actualItemWeight,
    maxSingleDim: Math.max(input.itemLength, input.itemWidth, input.itemHeight)
  };
}

function buildCurrentPackage(input, item) {
  return scorePackage({
    id: "current",
    type: input.currentType,
    label: `${PACKAGE_LABELS[input.currentType] || "Current package"} baseline`,
    length: input.currentLength,
    width: input.currentWidth,
    height: input.currentHeight,
    tare: input.currentTare,
    materialCost: input.currentMaterial + input.currentVoidCost,
    packSeconds: input.currentPackSeconds,
    damageRate: input.currentDamageRate,
    valid: true,
    status: "Baseline",
    notes: ["This is the current package entered in the model."]
  }, input, item);
}

function buildCandidates(input, item) {
  const base = {
    length: item.length,
    width: item.width,
    height: item.height
  };
  const totalWeight = item.actualItemWeight;
  const maxDim = Math.max(base.length, base.width, base.height);
  const candidates = [];

  const polyDims = dims(base.length + 2.25, base.width + 2, Math.max(0.75, base.height * 0.52));
  candidates.push({
    id: "polyMailer",
    type: "polyMailer",
    label: "Poly mailer",
    ...polyDims,
    tare: round2(0.05 + (polyDims.length * polyDims.width) / 6200),
    materialCost: round2(0.18 + (polyDims.length * polyDims.width) / 2600),
    packSeconds: 34,
    damageRate: adjustedDamageRate(input, "polyMailer"),
    valid: input.productBehavior !== "rigid" && input.damageSensitivity !== "high" && totalWeight <= 15 && maxDim <= 30,
    status: "Best for compressible, low-breakage items",
    notes: [
      "Lowest material and labor burden when the item can safely flex.",
      "Avoid this option for sharp, crushable, high-value, or presentation-sensitive products."
    ]
  });

  const paddedDims = dims(base.length + 2.5, base.width + 2.25, Math.max(1, base.height * 0.66));
  candidates.push({
    id: "paddedMailer",
    type: "paddedMailer",
    label: "Padded mailer",
    ...paddedDims,
    tare: round2(0.08 + (paddedDims.length * paddedDims.width) / 5200),
    materialCost: round2(0.34 + (paddedDims.length * paddedDims.width) / 2100),
    packSeconds: 42,
    damageRate: adjustedDamageRate(input, "paddedMailer"),
    valid: input.damageSensitivity !== "high" && totalWeight <= 18 && maxDim <= 28,
    status: "Adds light protection without carton void",
    notes: [
      "Useful when a poly mailer is too risky but carton DIM weight is excessive.",
      "Check corner protection if the product has rigid edges."
    ]
  });

  const rigidDims = dims(base.length + 1.5, base.width + 1.25, Math.max(0.65, base.height + 0.25));
  candidates.push({
    id: "rigidMailer",
    type: "rigidMailer",
    label: "Rigid mailer",
    ...rigidDims,
    tare: round2(0.12 + (rigidDims.length * rigidDims.width) / 5800),
    materialCost: round2(0.42 + (rigidDims.length * rigidDims.width) / 2400),
    packSeconds: 45,
    damageRate: adjustedDamageRate(input, "rigidMailer"),
    valid: base.height <= 1.75 && input.damageSensitivity !== "high" && totalWeight <= 8,
    status: "Flat-product fit",
    notes: [
      "Works for flat semi-rigid items where bend protection matters.",
      "Not a good fit for tall or high-fragility products."
    ]
  });

  const cartonDims = dims(base.length + 2, base.width + 2, base.height + 1.5);
  const cartonVolume = volume(cartonDims);
  candidates.push({
    id: "carton",
    type: "carton",
    label: "Corrugated carton",
    ...cartonDims,
    tare: round2(0.28 + cartonVolume / 6800),
    materialCost: round2(0.68 + cartonVolume / 7800),
    packSeconds: 72,
    damageRate: adjustedDamageRate(input, "carton"),
    valid: totalWeight <= 70 && longestPlusGirth(cartonDims) <= 130,
    status: "General-purpose safe fit",
    notes: [
      "Balanced option when protection matters more than soft-package savings.",
      "Watch DIM weight when the item occupies less than half the carton."
    ]
  });

  const multiDims = dims(base.length + 1.5, base.width + 1.5, base.height + 0.75);
  const multiVolume = volume(multiDims);
  candidates.push({
    id: "multiDepth",
    type: "multiDepth",
    label: "Multi-depth carton",
    ...multiDims,
    tare: round2(0.26 + multiVolume / 7600),
    materialCost: round2(0.78 + multiVolume / 8800),
    packSeconds: 66,
    damageRate: adjustedDamageRate(input, "multiDepth"),
    valid: totalWeight <= 70 && longestPlusGirth(multiDims) <= 130,
    status: "Best carton option for variable order depth",
    notes: [
      "Reduces void and DIM exposure while staying in a protective carton.",
      "Useful when order quantities vary but length and width stay predictable."
    ]
  });

  const cutDownDims = dims(
    Math.max(input.currentLength, base.length + 1.5),
    Math.max(input.currentWidth, base.width + 1.5),
    Math.min(input.currentHeight, base.height + 1)
  );
  candidates.push({
    id: "cutDown",
    type: "cutDown",
    label: "Cut down current carton",
    ...cutDownDims,
    tare: round2(Math.max(0.18, input.currentTare * 0.9)),
    materialCost: round2(Math.max(0.35, input.currentMaterial * 0.95 + input.currentVoidCost * 0.35)),
    packSeconds: input.currentPackSeconds + 18,
    damageRate: adjustedDamageRate(input, "cutDown"),
    valid: input.currentType === "carton" || input.currentType === "multiDepth",
    status: "Operational fix using current carton family",
    notes: [
      "Best if procurement cannot change package SKUs immediately.",
      "Labor can rise because cutting, scoring, or folding adds handling time."
    ]
  });

  if (totalWeight > 70 || longestPlusGirth(cartonDims) > 130 || item.maxSingleDim > 48) {
    const freightDims = dims(Math.max(base.length + 3, 30), Math.max(base.width + 3, 24), Math.max(base.height + 3, 18));
    candidates.push({
      id: "freight",
      type: "freight",
      label: "Freight case/LTL review",
      ...freightDims,
      tare: round2(2.8 + volume(freightDims) / 14000),
      materialCost: round2(5.5 + volume(freightDims) / 9000),
      packSeconds: 210,
      damageRate: adjustedDamageRate(input, "freight"),
      valid: true,
      status: "Parcel limits are likely stressed",
      notes: [
        "Modeled as a handling flag, not a carrier quote.",
        "Use freight rating when parcel billable weight or length-plus-girth crosses normal limits."
      ]
    });
  }

  return candidates;
}

function scorePackage(pkg, input, item) {
  const dimensions = dims(pkg.length, pkg.width, pkg.height);
  const pkgVolume = volume(dimensions);
  const actualWeight = item.actualItemWeight + Math.max(0, pkg.tare);
  const dimWeight = pkgVolume / input.dimDivisor;
  const billableWeight = Math.max(actualWeight, dimWeight);
  const shippingCost = billableWeight * input.ratePerLb;
  const laborCost = input.laborRate * (pkg.packSeconds / 3600);
  const damageReserve = (pkg.damageRate / 100) * input.damageCost;
  const materialCost = Math.max(0, pkg.materialCost);
  const totalCost = shippingCost + materialCost + laborCost + damageReserve;
  const utilization = pkgVolume > 0 ? item.occupiedVolume / pkgVolume : 0;

  const fitProblems = [];
  if (dimensions.length < item.length || dimensions.width < item.width || dimensions.height < item.height * 0.4) {
    fitProblems.push("tight physical fit");
  }
  if (utilization > 0.96 && input.damageSensitivity !== "low") {
    fitProblems.push("overpacked for damage risk");
  }
  if (dimWeight > actualWeight * 1.35) {
    fitProblems.push("DIM penalty");
  }
  if (pkg.valid === false) {
    fitProblems.push("not recommended for this item profile");
  }

  return {
    ...pkg,
    ...dimensions,
    volume: pkgVolume,
    actualWeight,
    dimWeight,
    billableWeight,
    shippingCost,
    materialCost,
    laborCost,
    damageReserve,
    totalCost,
    utilization,
    valid: pkg.valid !== false && fitProblems.length < 2,
    fitProblems
  };
}

function adjustedDamageRate(input, type) {
  let rate = input.currentDamageRate;
  const sensitivity = input.damageSensitivity;

  if (type === "polyMailer") rate += sensitivity === "medium" ? 0.5 : -0.25;
  if (type === "paddedMailer") rate += sensitivity === "medium" ? 0.15 : -0.2;
  if (type === "rigidMailer") rate -= 0.1;
  if (type === "carton") rate -= sensitivity === "high" ? 0.45 : 0.2;
  if (type === "multiDepth") rate -= sensitivity === "high" ? 0.4 : 0.25;
  if (type === "cutDown") rate -= 0.15;
  if (type === "freight") rate -= 0.35;

  if (input.productBehavior === "rigid" && (type === "polyMailer" || type === "paddedMailer")) rate += 0.7;
  return clamp(round2(rate), 0.05, 100);
}

function render() {
  const input = readInputs();
  document.getElementById("stackingEfficiencyValue").textContent = String(Math.round(input.stackingEfficiency));
  latestResult = calculate(input);
  updateSummary(latestResult);
  updateMetrics(latestResult);
  updateDetails(latestResult);
  updateTable(latestResult);
  drawCostChart(document.getElementById("costChart"), latestResult);
  drawDimChart(document.getElementById("dimChart"), latestResult);
  drawFitChart(document.getElementById("fitChart"), latestResult);
}

function updateSummary(result) {
  const { recommended, current, input } = result;
  const savingsText = formatCurrency(Math.abs(recommended.annualSavings));
  const saves = recommended.annualSavings >= 0;
  const dimDelta = recommended.billableWeight - current.billableWeight;
  const utilText = formatPercent(recommended.utilization);

  setText("recommendationTitle", recommended.label);
  setText("recommendationSummary", `${recommended.label} models at ${formatCurrency(recommended.totalCost)} per order with ${utilText} utilization. It ${saves ? "saves" : "adds"} ${savingsText} per year at ${formatNumber(input.monthlyOrders)} monthly orders versus the current package.`);
  setText("recommendationBadge", saves ? "Savings found" : "Cost guardrail");
  document.getElementById("recommendationBadge").style.background = saves ? "#173f3b" : "#7a3d17";

  setText("annualSavings", `${saves ? "" : "-"}${savingsText}`);
  setText("annualSavingsNote", saves ? "Modeled annual savings" : "Modeled annual cost increase");
  setText("costPerOrder", formatCurrency(recommended.totalCost));
  setText("costPerOrderNote", `Current: ${formatCurrency(current.totalCost)}`);
  setText("utilizationMetric", utilText);
  setText("utilizationNote", `Current: ${formatPercent(current.utilization)}`);
  setText("billableWeight", `${formatNumber(recommended.billableWeight)} lb`);
  setText("billableWeightNote", dimDelta <= 0 ? `${formatNumber(Math.abs(dimDelta))} lb lower than current` : `${formatNumber(dimDelta)} lb higher than current`);
}

function updateMetrics(result) {
  const { recommended } = result;
  setText("specType", recommended.label);
  setText("specSize", `${formatNumber(recommended.length)} x ${formatNumber(recommended.width)} x ${formatNumber(recommended.height)} in`);
  setText("specTare", `${formatNumber(recommended.tare)} lb`);
  setText("specMaterial", formatCurrency(recommended.materialCost));
  setText("specLabor", `${formatNumber(recommended.packSeconds)} sec`);
}

function updateDetails(result) {
  const { recommended, current, input } = result;
  const reasons = [];
  const annualSavings = recommended.annualSavings;
  const utilDelta = recommended.utilization - current.utilization;
  const billableDelta = current.billableWeight - recommended.billableWeight;

  if (annualSavings >= 0) {
    reasons.push(`Modeled annual cost drops by ${formatCurrency(annualSavings)} at ${formatNumber(input.monthlyOrders)} monthly orders.`);
  } else {
    reasons.push(`The model flags ${formatCurrency(Math.abs(annualSavings))} in added annual cost, so use this only if damage reduction or customer presentation justifies it.`);
  }
  if (billableDelta > 0.05) {
    reasons.push(`Billable weight falls by ${formatNumber(billableDelta)} lb per order, mainly from lower cubic volume.`);
  } else if (billableDelta < -0.05) {
    reasons.push(`Billable weight rises by ${formatNumber(Math.abs(billableDelta))} lb, so the package should be used for protection rather than freight savings.`);
  } else {
    reasons.push("Billable weight is roughly flat; labor, material, and damage reserve drive the decision.");
  }
  if (utilDelta > 0.05) {
    reasons.push(`Utilization improves from ${formatPercent(current.utilization)} to ${formatPercent(recommended.utilization)}.`);
  } else if (recommended.utilization > 0.92) {
    reasons.push("Utilization is very high; test pack speed and damage before moving all volume.");
  } else {
    reasons.push(`Utilization remains in a workable band at ${formatPercent(recommended.utilization)}.`);
  }
  recommended.notes.forEach((note) => reasons.push(note));
  if (recommended.fitProblems.length) {
    reasons.push(`Watch-outs: ${recommended.fitProblems.join(", ")}.`);
  }

  const list = document.getElementById("reasonList");
  list.innerHTML = "";
  reasons.slice(0, 7).forEach((reason) => {
    const li = document.createElement("li");
    li.textContent = reason;
    list.appendChild(li);
  });
}

function updateTable(result) {
  const body = document.getElementById("candidateTable");
  body.innerHTML = "";
  result.candidates
    .slice()
    .sort((a, b) => {
      if (a.type === "current") return -1;
      if (b.type === "current") return 1;
      if (a.valid !== b.valid) return a.valid ? -1 : 1;
      return a.totalCost - b.totalCost;
    })
    .forEach((candidate) => {
      const tr = document.createElement("tr");
      if (candidate.label === result.recommended.label) tr.classList.add("recommended-row");
      const impact = candidate.annualImpact || 0;
      const status = candidate.valid ? candidate.status : candidate.fitProblems.join(", ") || candidate.status;
      tr.innerHTML = `
        <td>${escapeHtml(candidate.label)}</td>
        <td>${formatNumber(candidate.length)} x ${formatNumber(candidate.width)} x ${formatNumber(candidate.height)}</td>
        <td>${formatPercent(candidate.utilization)}</td>
        <td>${formatNumber(candidate.billableWeight)}</td>
        <td>${formatCurrency(candidate.totalCost)}</td>
        <td>${impact >= 0 ? "" : "-"}${formatCurrency(Math.abs(impact))}</td>
        <td><span class="${candidate.valid ? "fit-ok" : "fit-warning"}">${escapeHtml(status)}</span></td>
      `;
      body.appendChild(tr);
    });
}

function drawCostChart(canvas, result) {
  const currentAnnual = annualComponents(result.current, result.input.monthlyOrders);
  const recommendedAnnual = annualComponents(result.recommended, result.input.monthlyOrders);
  const labels = ["Ship", "Material", "Labor", "Damage"];
  const keys = ["shipping", "material", "labor", "damage"];
  const colors = [COLORS.shipping, COLORS.material, COLORS.labor, COLORS.damage];
  const max = Math.max(sum(Object.values(currentAnnual)), sum(Object.values(recommendedAnnual)), 1);
  const ctx = setupCanvas(canvas);
  const { width, height } = canvas.getBoundingClientRect();
  const pad = 34;
  const barWidth = Math.min(86, (width - pad * 2) / 5);
  const chartHeight = height - 86;
  const baseY = height - 50;
  const positions = [
    { x: width * 0.34, label: "Current", data: currentAnnual },
    { x: width * 0.66, label: "Recommended", data: recommendedAnnual }
  ];

  drawAxis(ctx, pad, baseY, width - pad, baseY);
  positions.forEach((bar) => {
    let y = baseY;
    keys.forEach((key, index) => {
      const h = (bar.data[key] / max) * chartHeight;
      ctx.fillStyle = colors[index];
      ctx.fillRect(bar.x - barWidth / 2, y - h, barWidth, h);
      y -= h;
    });
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = "center";
    ctx.font = "700 13px Inter, system-ui, sans-serif";
    ctx.fillText(bar.label, bar.x, baseY + 22);
    ctx.font = "700 14px Inter, system-ui, sans-serif";
    ctx.fillText(formatCurrency(sum(Object.values(bar.data))), bar.x, y - 10);
  });

  drawLegend(ctx, labels, colors, pad, 22);
}

function drawDimChart(canvas, result) {
  const ctx = setupCanvas(canvas);
  const { width, height } = canvas.getBoundingClientRect();
  const pad = 42;
  const chartWidth = width - pad * 2 - 90;
  const rows = [
    ["Current actual", result.current.actualWeight, COLORS.current],
    ["Current DIM", result.current.dimWeight, COLORS.blue],
    ["Current billable", result.current.billableWeight, COLORS.coral],
    ["Recommended actual", result.recommended.actualWeight, COLORS.current],
    ["Recommended DIM", result.recommended.dimWeight, COLORS.blue],
    ["Recommended billable", result.recommended.billableWeight, COLORS.green]
  ];
  const max = Math.max(...rows.map((row) => row[1]), 1);
  const rowHeight = (height - 48) / rows.length;

  ctx.font = "700 12px Inter, system-ui, sans-serif";
  rows.forEach((row, index) => {
    const y = 28 + index * rowHeight;
    const barLength = (row[1] / max) * chartWidth;
    ctx.fillStyle = COLORS.muted;
    ctx.textAlign = "left";
    ctx.fillText(row[0], pad, y + 14);
    ctx.fillStyle = "#edf3f1";
    ctx.fillRect(pad + 145, y, chartWidth, 18);
    ctx.fillStyle = row[2];
    ctx.fillRect(pad + 145, y, barLength, 18);
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = "right";
    ctx.fillText(`${formatNumber(row[1])} lb`, width - pad, y + 14);
  });
}

function drawFitChart(canvas, result) {
  const ctx = setupCanvas(canvas);
  const { width, height } = canvas.getBoundingClientRect();
  const boxes = [
    { title: "Current", pkg: result.current, color: COLORS.current },
    { title: "Recommended", pkg: result.recommended, color: COLORS.green }
  ];
  const maxVolume = Math.max(result.current.volume, result.recommended.volume, 1);
  const panelWidth = (width - 72) / 2;

  boxes.forEach((box, index) => {
    const x = 28 + index * (panelWidth + 16);
    const y = 36;
    const areaScale = Math.sqrt(box.pkg.volume / maxVolume);
    const boxW = Math.max(160, panelWidth * 0.78 * areaScale);
    const boxH = Math.max(82, (height - 96) * areaScale);
    const boxX = x + (panelWidth - boxW) / 2;
    const boxY = y + (height - 108 - boxH) / 2;
    const fillH = Math.min(boxH, Math.max(8, boxH * clamp(box.pkg.utilization, 0.02, 1.1)));

    ctx.fillStyle = "#f8fbfa";
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    roundRect(ctx, x, 18, panelWidth, height - 36, 8, true, true);

    ctx.fillStyle = "rgba(15, 118, 110, 0.16)";
    ctx.fillRect(boxX, boxY + boxH - fillH, boxW, fillH);
    ctx.strokeStyle = box.color;
    ctx.lineWidth = 3;
    roundRect(ctx, boxX, boxY, boxW, boxH, 8, false, true);

    ctx.fillStyle = COLORS.ink;
    ctx.font = "800 15px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(box.title, x + panelWidth / 2, height - 64);
    ctx.font = "700 13px Inter, system-ui, sans-serif";
    ctx.fillText(`${formatNumber(box.pkg.length)} x ${formatNumber(box.pkg.width)} x ${formatNumber(box.pkg.height)} in`, x + panelWidth / 2, height - 42);
    ctx.fillStyle = COLORS.muted;
    ctx.font = "700 12px Inter, system-ui, sans-serif";
    ctx.fillText(`${formatPercent(box.pkg.utilization)} utilization`, x + panelWidth / 2, height - 22);
  });
}

function annualComponents(pkg, monthlyOrders) {
  const multiplier = monthlyOrders * 12;
  return {
    shipping: pkg.shippingCost * multiplier,
    material: pkg.materialCost * multiplier,
    labor: pkg.laborCost * multiplier,
    damage: pkg.damageReserve * multiplier
  };
}

function applyScenario(name) {
  const scenario = SCENARIOS[name];
  if (!scenario) return;
  Object.entries(scenario).forEach(([id, value]) => {
    const input = document.getElementById(id);
    if (!input) return;
    input.value = value;
  });
  render();
}

async function copyResult() {
  if (!latestResult) render();
  const text = buildMarkdownSummary(latestResult);
  await copyText(text);
  setStatus("Copied result summary.");
}

async function shareResult() {
  const params = new URLSearchParams();
  FIELD_IDS.forEach((id) => {
    const input = document.getElementById(id);
    if (input) params.set(id, input.value);
  });
  const url = new URL(window.location.href);
  url.search = params.toString();
  window.history.replaceState({}, "", url);
  await copyText(url.href);
  setStatus("Share URL copied and added to the address bar.");
}

function downloadCsv() {
  if (!latestResult) render();
  const rows = [
    ["package", "size_in", "utilization", "actual_weight_lb", "dim_weight_lb", "billable_weight_lb", "cost_per_order", "annual_impact", "status"],
    ...latestResult.candidates.map((candidate) => [
      candidate.label,
      `${candidate.length}x${candidate.width}x${candidate.height}`,
      round2(candidate.utilization),
      round2(candidate.actualWeight),
      round2(candidate.dimWeight),
      round2(candidate.billableWeight),
      round2(candidate.totalCost),
      round2(candidate.annualImpact || 0),
      candidate.valid ? candidate.status : candidate.fitProblems.join("; ")
    ])
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "packrift-flex-packaging-fit-lab-result.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
  setStatus("CSV exported from local browser data.");
}

function loadFromUrl() {
  const params = new URLSearchParams(window.location.search);
  FIELD_IDS.forEach((id) => {
    if (!params.has(id)) return;
    const input = document.getElementById(id);
    if (!input) return;
    input.value = params.get(id);
  });
}

function buildMarkdownSummary(result) {
  const { recommended, current, input } = result;
  return [
    "# Packrift Flex Packaging Fit Lab Result",
    "",
    `Recommended package: ${recommended.label}`,
    `Recommended size: ${formatNumber(recommended.length)} x ${formatNumber(recommended.width)} x ${formatNumber(recommended.height)} in`,
    `Cost per order: ${formatCurrency(recommended.totalCost)} (current ${formatCurrency(current.totalCost)})`,
    `Annual impact: ${recommended.annualSavings >= 0 ? "saves" : "adds"} ${formatCurrency(Math.abs(recommended.annualSavings))} at ${formatNumber(input.monthlyOrders)} monthly orders`,
    `Utilization: ${formatPercent(recommended.utilization)} (current ${formatPercent(current.utilization)})`,
    `Billable weight: ${formatNumber(recommended.billableWeight)} lb (current ${formatNumber(current.billableWeight)} lb)`,
    `DIM divisor: ${formatNumber(input.dimDivisor)}`,
    "",
    "Top reasons:",
    ...Array.from(document.querySelectorAll("#reasonList li")).slice(0, 5).map((li) => `- ${li.textContent}`)
  ].join("\n");
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
}

function setupCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * scale));
  canvas.height = Math.max(1, Math.floor(rect.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  return ctx;
}

function drawAxis(ctx, x1, y1, x2, y2) {
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawLegend(ctx, labels, colors, x, y) {
  ctx.textAlign = "left";
  const spacing = 88;
  labels.forEach((label, index) => {
    const offset = index * spacing;
    ctx.fillStyle = colors[index];
    ctx.fillRect(x + offset, y, 12, 12);
    ctx.fillStyle = COLORS.muted;
    ctx.font = "700 12px Inter, system-ui, sans-serif";
    ctx.fillText(label, x + offset + 18, y + 11);
  });
}

function roundRect(ctx, x, y, width, height, radius, fill, stroke) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

function dims(length, width, height) {
  const sortedBase = [Math.max(0.1, length), Math.max(0.1, width)].sort((a, b) => b - a);
  return {
    length: roundQuarter(sortedBase[0]),
    width: roundQuarter(sortedBase[1]),
    height: roundQuarter(Math.max(0.1, height))
  };
}

function volume(pkg) {
  return Math.max(0, pkg.length * pkg.width * pkg.height);
}

function longestPlusGirth(pkg) {
  const sides = [pkg.length, pkg.width, pkg.height].sort((a, b) => b - a);
  return sides[0] + 2 * (sides[1] + sides[2]);
}

function numberValue(id, fallback) {
  const input = document.getElementById(id);
  if (!input) return fallback;
  const value = Number.parseFloat(input.value);
  return Number.isFinite(value) ? value : fallback;
}

function stringValue(id, fallback) {
  const input = document.getElementById(id);
  return input ? input.value : fallback;
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function setStatus(message) {
  setText("statusLine", message);
  window.setTimeout(() => {
    const status = document.getElementById("statusLine");
    if (status && status.textContent === message) status.textContent = "";
  }, 3500);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 1000 ? 0 : 2
  }).format(value);
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: value >= 100 ? 0 : 2
  }).format(value);
}

function formatPercent(value) {
  return `${formatNumber(value * 100)}%`;
}

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundQuarter(value) {
  return Math.ceil(value * 4) / 4;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function csvCell(value) {
  const text = String(value ?? "");
  if (text.includes(",") || text.includes("\"") || text.includes("\n")) {
    return `"${text.replace(/"/g, "\"\"")}"`;
  }
  return text;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
