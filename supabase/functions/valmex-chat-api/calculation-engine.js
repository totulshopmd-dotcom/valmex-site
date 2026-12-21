(function (root) {
  "use strict";
  function roofGeometry(state) {
    const sideA = Number(state.length) + 2 * Number(state.eave);
    const sideB = Number(state.width) + 2 * Number(state.eave);
    const pitch = Number(state.pitch) * Math.PI / 180;
    if (!Number.isFinite(sideA) || !Number.isFinite(sideB) || sideA <= 0 || sideB <= 0 ||
        !Number.isFinite(pitch) || pitch < 0 || pitch >= Math.PI / 2) return null;

    // Normalize the footprint so swapping the entered length and width cannot
    // change the geometry. L is always the long side; W is the short side.
    const L = Math.max(sideA, sideB);
    const W = Math.min(sideA, sideB);
    const slopes = Number(state.slopes);
    const halfSpan = W / 2;
    const slopeDepth = halfSpan / Math.cos(pitch);
    const rise = halfSpan * Math.tan(pitch);
    const ridgeLength = slopes === 1 ? 0 :
      slopes === 2 ? L :
      slopes === 3 ? Math.max(0, L - W / 2) :
      slopes === 4 ? Math.max(0, L - W) : 0;
    const hipLength = Math.sqrt(2 * halfSpan ** 2 + rise ** 2);
    return { L, W, pitch, halfSpan, ridgeLength, slopeDepth, rise, hipLength };
  }
  function geometricArea(state) {
    const g = roofGeometry(state);
    if (!g) return 0;
    const slopes = Number(state.slopes);
    const footprint = g.L * g.W;
    const sidePlanesDepth = g.slopeDepth;

    // 1 and 2 slopes: one or two rectangular planes.
    if (slopes === 1) return footprint / Math.cos(g.pitch);
    if (slopes === 2) return footprint / Math.cos(g.pitch);

    // 3 slopes: two side trapezoids plus one rear hip triangle.
    // The hip plane is steeper than the side planes; its true slant height
    // is calculated diagonally in plan and vertically.
    if (slopes === 3) {
      const ridge = Math.max(0, g.L - g.W / 2);
      const sidePlanes = (g.L + ridge) * sidePlanesDepth;
      const rearHipPlane = 0.5 * g.W * sidePlanesDepth;
      return sidePlanes + rearHipPlane;
    }

    // 4 slopes: two side trapezoids plus two triangular hip-end planes.
    if (slopes === 4) {
      const ridge = Math.max(0, g.L - g.W);
      const sideTrapezoids = (g.L + ridge) * sidePlanesDepth;
      const hipTriangles = g.W * sidePlanesDepth;
      return sideTrapezoids + hipTriangles;
    }
    return 0;
  }
  // VALMEX tile allowance: 3 slopes +2.5%, 4 slopes +5%.
  // 1- and 2-slope roofs keep the exact geometric area.
  function area(state) {
    const baseArea = geometricArea(state);
    const slopes = Number(state.slopes);
    const wasteFactor = slopes === 3 ? 1.025 : slopes === 4 ? 1.05 : 1;
    return baseArea * wasteFactor;
  }
  function wood(state) {
    const g = roofGeometry(state), A = geometricArea(state);
    if (!g) return { rafters: 0, counter: 0, battens: 0, total: 0,
      rafterLengthTotal: 0, counterLengthTotal: 0, battenLengthTotal: 0 };
    const longSide = g.L, shortSide = g.W;
    const slopes = Number(state.slopes);
    const sectionRafter = .05 * .15, sectionCounter = .05 * .03, sectionBatten = .10 * .03;
    let rafterLengthTotal = 0, counterLengthTotal = 0, battenLengthTotal = 0;

    if (slopes === 1) {
      const rafterLines = Math.ceil(longSide / .8) + 1;
      rafterLengthTotal = rafterLines * (shortSide / Math.cos(g.pitch));
      counterLengthTotal = rafterLengthTotal;
      const rows = Math.ceil((shortSide / Math.cos(g.pitch)) / .30) + 1;
      battenLengthTotal = rows * longSide;
    } else if (slopes === 2) {
      const rafterPairs = Math.ceil(longSide / .8) + 1;
      rafterLengthTotal = rafterPairs * 2 * g.slopeDepth;
      counterLengthTotal = rafterLengthTotal;
      const rows = Math.ceil(g.slopeDepth / .30) + 1;
      battenLengthTotal = rows * 2 * longSide;
    } else if (slopes === 3) {
      const sideRafterLines = Math.ceil(longSide / .8) + 1;
      rafterLengthTotal = sideRafterLines * 2 * g.slopeDepth + 2 * g.hipLength;
      counterLengthTotal = rafterLengthTotal;
      battenLengthTotal = A / .30;
    } else if (slopes === 4) {
      const ridge = Math.max(0, longSide - shortSide);
      const commonPairs = Math.ceil(ridge / .8) + 1;
      const commonLength = commonPairs * 2 * g.slopeDepth;
      const hipTotal = 4 * g.hipLength;
      const endRafters = Math.ceil((shortSide / 2) / .8) * 2;
      const endCommonLength = endRafters * g.slopeDepth;
      rafterLengthTotal = commonLength + hipTotal + endCommonLength;
      counterLengthTotal = rafterLengthTotal;
      battenLengthTotal = A / .30;
    }

    const rafters = rafterLengthTotal * sectionRafter;
    const counter = counterLengthTotal * sectionCounter;
    const battens = battenLengthTotal * sectionBatten;
    return { rafters, counter, battens, total: rafters + counter + battens,
      rafterLengthTotal, counterLengthTotal, battenLengthTotal };
  }

  // Lungimea totală a marginilor șandramei, măsurată în metri liniari.
  // Lățimea șandramei rămâne măsurată orizontal, conform geometriei din calculator.
  function eaveCladdingLength(state) {
    const sideA = Math.max(0, Number(state.length) || 0);
    const sideB = Math.max(0, Number(state.width) || 0);
    const pitch = Number(state.pitch) * Math.PI / 180;
    if (sideA <= 0 || sideB <= 0 ||
        !Number.isFinite(pitch) || pitch < 0 || pitch >= Math.PI / 2) return 0;
    const L = Math.max(sideA, sideB);
    const W = Math.min(sideA, sideB);
    const inclinedSide = (W / 2) / Math.cos(pitch);
    const slopes = Number(state.slopes);
    if (slopes === 2) return Math.max(0, 2 * L + 4 * inclinedSide);
    if (slopes === 3) return Math.max(0, 2 * L + 2 * inclinedSide + W);
    if (slopes === 4 || slopes === 1) return Math.max(0, 2 * L + 2 * W);
    return 0;
  }

  // Suprafața închiderii metalice inferioare a șandramei.
  // Nu se adaugă la suprafața acoperișului; servește numai la evaluarea materialului.
  function eaveCladdingArea(state) {
    const depth = Math.max(0, Number(state.eave) || 0);
    return depth * eaveCladdingLength(state);
  }

  function packCatalogLengths(length, availableLengths) {
    const target = Math.max(0, Number(length) || 0);
    if (target <= 0) return { counts: {}, pieces: 0, covered: 0 };
    const sizes = [...availableLengths].sort((a, b) => b - a);
    const maxCounts = sizes.map(size => Math.ceil(target / size) + 1);
    let best = null;
    function search(index, counts, covered, pieces) {
      if (index === sizes.length) {
        if (covered + 1e-8 < target) return;
        const candidate = { counts: { ...counts }, pieces, covered };
        const waste = covered - target;
        if (!best || pieces < best.pieces ||
            (pieces === best.pieces && waste < best.covered - target - 1e-8) ||
            (pieces === best.pieces && Math.abs(waste - (best.covered - target)) < 1e-8 &&
             (counts[sizes[0]] || 0) > (best.counts[sizes[0]] || 0))) best = candidate;
        return;
      }
      const size = sizes[index];
      for (let count = 0; count <= maxCounts[index]; count++) {
        if (best && pieces + count > best.pieces) break;
        counts[size] = count;
        search(index + 1, counts, covered + count * size, pieces + count);
      }
    }
    search(0, {}, 0, 0);
    return best || { counts: {}, pieces: 0, covered: 0 };
  }

  function drainageEstimate(state) {
    const g = roofGeometry(state);
    if (!g) return { gutter: 0, gutterRuns: [], ridge: 0, downpipes: 0,
      downpipeLength: 0, hooks: 0, collars: 0, corners: 0, endCaps: 0 };
    const slopes = Number(state.slopes);
    const gutterRuns = slopes === 4 ? [g.L, g.L, g.W, g.W] :
      slopes === 3 ? [g.L, g.L, g.W] :
      slopes === 1 ? [g.L] : [g.L, g.L];
    const gutter = gutterRuns.reduce((sum, value) => sum + value, 0);
    const ridge = slopes === 4 ? Math.max(0, g.L - g.W) :
      slopes === 3 ? Math.max(0, g.L - g.W / 2) :
      slopes === 1 ? 0 : g.ridgeLength;
    const downpipes = Math.max(2, Math.ceil(gutter / 12));
    const downpipeLength = downpipes * Math.max(0, Number(state.drainHeight) || 0);
    return {
      gutter, gutterRuns, ridge, downpipes, downpipeLength,
      hooks: Math.ceil(gutter / 0.6),
      collars: Math.ceil(downpipeLength / 2),
      corners: slopes === 4 ? 4 : slopes === 3 ? 2 : 0,
      endCaps: slopes === 4 ? 0 : slopes === 3 ? 2 : slopes === 2 ? 4 : 2
    };
  }

  function drainageSystem(state, settings) {
    const estimate = drainageEstimate(state);
    const catalog = settings.materialCatalog || {};
    const items = [];
    const add = (key, quantity, detail) => {
      const qty = Math.max(0, Number(quantity) || 0);
      if (!qty) return;
      const material = catalog[key] || {};
      const clientUnitPrice = Math.max(0, Number(material.client_price) || 0);
      const internalUnitPrice = Math.max(0, Number(material.internal_price) || 0);
      items.push({
        key, name: material.material_name || key, unit: material.unit || "buc",
        quantity: qty, clientUnitPrice, internalUnitPrice,
        clientTotal: qty * clientUnitPrice, internalTotal: qty * internalUnitPrice,
        detail: detail || ""
      });
    };
    const gutterPieces = { 2: 0, 3: 0, 4: 0 };
    let gutterConnectors = 0;
    for (const run of estimate.gutterRuns) {
      const packed = packCatalogLengths(run, [4, 3, 2]);
      gutterPieces[2] += packed.counts[2] || 0;
      gutterPieces[3] += packed.counts[3] || 0;
      gutterPieces[4] += packed.counts[4] || 0;
      gutterConnectors += Math.max(0, packed.pieces - 1);
    }
    add("gutter_jb4000", gutterPieces[4], "Jgheab 4 m; repartizare estimativă pe fiecare latură");
    add("gutter_jb3000", gutterPieces[3], "Jgheab 3 m; repartizare estimativă pe fiecare latură");
    add("gutter_jb2000", gutterPieces[2], "Jgheab 2 m; repartizare estimativă pe fiecare latură");
    add("gutter_cj", gutterConnectors, "Colier de îmbinare pentru fiecare legătură între segmentele de jgheab");
    add("gutter_ke90", estimate.corners, "Colțuri exterioare de 90° estimate după configurația acoperișului");
    add("gutter_ob", estimate.endCaps, "Capete libere ale liniilor de jgheab");
    add("gutter_kr70", estimate.hooks, "Cârlig KR-70; pas estimativ de 60 cm");
    add("gutter_gl", estimate.downpipes, "Guler / racord pentru fiecare burlan");
    add("gutter_cs87", estimate.downpipes, "Cot superior pentru fiecare burlan");
    add("gutter_ci87", estimate.downpipes, "Cot inferior pentru fiecare burlan");

    const pipePieces = { 1: 0, 2: 0, 3: 0 };
    let pipeConnectors = 0;
    const pipeLength = Math.max(0, Number(state.drainHeight) || 0);
    for (let i = 0; i < estimate.downpipes; i++) {
      const packed = packCatalogLengths(pipeLength, [3, 2, 1]);
      pipePieces[1] += packed.counts[1] || 0;
      pipePieces[2] += packed.counts[2] || 0;
      pipePieces[3] += packed.counts[3] || 0;
      pipeConnectors += Math.max(0, packed.pieces - 1);
    }
    add("gutter_bu873000", pipePieces[3], "Burlan 3 m; tăiere la înălțimea necesară");
    add("gutter_bu872000", pipePieces[2], "Burlan 2 m; tăiere la înălțimea necesară");
    add("gutter_bu871000", pipePieces[1], "Burlan 1 m; completare până la înălțimea necesară");
    add("gutter_ct87", pipeConnectors, "Cuplaje între segmentele de burlan");
    add("gutter_btp87", estimate.collars, "Brățară de fixare la fiecare aproximativ 2 m");

    const clientTotal = items.reduce((sum, item) => sum + item.clientTotal, 0);
    const internalTotal = items.reduce((sum, item) => sum + item.internalTotal, 0);
    return { ...estimate, items, clientTotal, internalTotal };
  }

  function commissions(state, settings) {
    const months = Number(state.months) || 0;
    const key = months <= 6 ? 6 : months <= 10 ? 10 : 12;
    return Number(settings.commission[key]) || 0;
  }
  function costs(state, settings) {
    const A = area(state), woodVol = wood(state);
    const roofIncluded = ["turnkey"].includes(state.type);
    const tile = (roofIncluded || state.type === "materials") ? A * settings.tileCost : 0;
    const accessories = roofIncluded ? tile * settings.accessoriesPercent / 100 : 0;
    const labor = roofIncluded ? A * settings.laborCost : (state.type === "install" ? A * settings.laborCost : 0);
    const consumables = roofIncluded ? settings.consumables : 0;
    const woodCost = roofIncluded ? woodVol.total * settings.woodCostPerM3 : 0;
    const roundCurrency = value => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
    const scopeOptionsActive = Number(state.scopeOptionsVersion) >= 2;
    const revisedScopeOptions = Number(state.scopeOptionsVersion) >= 3;
    const eavePricingV4 = Number(state.scopeOptionsVersion) >= 4;
    const promotionFeatureActive = Number(state.scopeOptionsVersion) >= 5 && roofIncluded;
    const selectedPromoIds = new Set(Array.isArray(state.promoGifts) ? state.promoGifts.map(String) : []);
    const configuredPromotions = Array.isArray(settings.promotionGifts) ? settings.promotionGifts : [];
    const snapshotPromotions = Number(state.promotionSnapshotVersion) >= 1 && Array.isArray(state.promotionSnapshot)
      ? state.promotionSnapshot : [];
    const selectedPromoFormulas = new Set(configuredPromotions
      .filter(item => item && item.active !== false && selectedPromoIds.has(String(item.id)))
      .map(item => String(item.formula || "")));
    snapshotPromotions.forEach(item => { if (item && item.formula) selectedPromoFormulas.add(String(item.formula)); });
    const eaveGiftSelected = promotionFeatureActive && selectedPromoFormulas.has("eave_cladding");
    const woodGiftSelected = promotionFeatureActive && selectedPromoFormulas.has("wood");
    const woodExcluded = revisedScopeOptions
      ? state.woodIncluded === "no" && !woodGiftSelected
      : state.woodProvided === "yes";
    // Versiunile vechi își păstrează formula arhivată. Din versiunea 4,
    // materialul se evaluează la costul central al țiglei (lei/m²), iar montajul
    // se evaluează separat la tariful central al șandramei (lei/ml).
    const soffitMaterialClientPrice = Math.max(0, Number(settings.materialCatalog?.tile_cost?.client_price) || 0);
    const soffitLaborClientPrice = Math.max(0, Number(settings.laborSalePerM2) || 0);
    const soffitMaterialUnitPrice = eavePricingV4
      ? Math.max(0, Number(settings.materialCatalog?.tile_cost?.internal_price ?? settings.tileCost) || 0)
      : Math.max(0, Number(settings.tileCost) || 0);
    const soffitLaborUnitPrice = eavePricingV4
      ? Math.max(0, Number(settings.eaveCladdingLaborPerMl) || 0)
      : Math.max(0, Number(settings.laborCost) || 0);
    const soffitClientRate = soffitMaterialClientPrice + soffitLaborClientPrice;
    const soffitLength = scopeOptionsActive && roofIncluded ? eaveCladdingLength(state) : 0;
    const soffitArea = scopeOptionsActive && roofIncluded ? eaveCladdingArea(state) : 0;
    const soffitIncluded = scopeOptionsActive && roofIncluded && (state.eaveCladding === "yes" || eaveGiftSelected);
    const soffitMaterialCost = soffitIncluded
      ? roundCurrency(soffitArea * (eavePricingV4 ? soffitMaterialUnitPrice : Math.max(0, Number(settings.tileCost) || 0))) : 0;
    const soffitLaborCost = soffitIncluded
      ? roundCurrency(eavePricingV4 ? soffitLength * soffitLaborUnitPrice : soffitArea * Math.max(0, Number(settings.laborCost) || 0)) : 0;
    const soffitMaterialDeduction = eavePricingV4 ? roundCurrency(soffitArea * soffitMaterialUnitPrice) : 0;
    const soffitLaborDeduction = eavePricingV4 ? roundCurrency(soffitLength * soffitLaborUnitPrice) : 0;
    const soffitDeduction = scopeOptionsActive && roofIncluded && state.eaveCladding === "no" && !eaveGiftSelected
      ? eavePricingV4
        ? soffitMaterialDeduction + soffitLaborDeduction
        : soffitArea * (revisedScopeOptions ? soffitClientRate : Number(settings.tileCost) || 0)
      : 0;
    const woodDeduction = scopeOptionsActive && roofIncluded && woodExcluded ? woodCost : 0;
    const drainage = scopeOptionsActive && roofIncluded ? drainageSystem(state, settings) : { items: [], clientTotal: 0, internalTotal: 0 };
    const drainageDeduction = scopeOptionsActive && roofIncluded && !revisedScopeOptions && state.drainageRequired === "no" ? drainage.clientTotal : 0;
    const drainageInternalCost = scopeOptionsActive && roofIncluded && (revisedScopeOptions || state.drainageRequired === "yes") ? drainage.internalTotal : 0;
    const calculatedPromotionDetails = promotionFeatureActive
      ? configuredPromotions.filter(item => item && item.active !== false && selectedPromoIds.has(String(item.id))).map(item => {
        const formula = String(item.formula || "");
        if (formula === "eave_cladding") {
          const materialTotal = roundCurrency(soffitArea * soffitMaterialUnitPrice);
          const laborTotal = roundCurrency(soffitLength * soffitLaborUnitPrice);
          return {
            id: String(item.id), label: String(item.label || "Șandrama cadou"), formula,
            amount: roundCurrency(materialTotal + laborTotal),
            internalCost: roundCurrency(materialTotal + laborTotal),
            breakdown: [
              { label: "Material șandramă", quantity: soffitArea, unit: "m²", unitPrice: soffitMaterialUnitPrice, total: materialTotal, internalUnitPrice: soffitMaterialUnitPrice, internalTotal: materialTotal },
              { label: "Manoperă șandramă", quantity: soffitLength, unit: "ml", unitPrice: soffitLaborUnitPrice, total: laborTotal, internalUnitPrice: soffitLaborUnitPrice, internalTotal: laborTotal }
            ]
          };
        }
        if (formula === "wood") {
          return {
            id: String(item.id), label: String(item.label || "Lemnul cadou"), formula,
            amount: roundCurrency(woodCost), internalCost: roundCurrency(woodCost),
            breakdown: [{ label: "Lemn structură", quantity: woodVol.total, unit: "m³", unitPrice: Number(settings.woodCostPerM3) || 0, total: roundCurrency(woodCost), internalUnitPrice: Number(settings.woodCostPerM3) || 0, internalTotal: roundCurrency(woodCost) }]
          };
        }
        if (formula === "fixed_value") {
          const amount = roundCurrency(Math.max(0, Number(item.clientValue) || 0));
          const internalCost = roundCurrency(Math.max(0, Number(item.internalCost) || 0));
          return {
            id: String(item.id), label: String(item.label || "Cadou promoțional"), formula,
            amount, internalCost,
            breakdown: [{
              label: "Valoare introdusă în centralizator", quantity: 1, unit: "cadou",
              unitPrice: amount, total: amount, internalUnitPrice: internalCost, internalTotal: internalCost
            }]
          };
        }
        if (formula === "drainage") {
          return {
            id: String(item.id), label: String(item.label || "Sistemul de scurgere cadou"), formula,
            amount: roundCurrency(drainage.clientTotal), internalCost: roundCurrency(drainage.internalTotal),
            breakdown: (drainage.items || []).map(entry => ({
              label: entry.name, quantity: entry.quantity, unit: entry.unit,
              unitPrice: entry.clientUnitPrice, total: roundCurrency(entry.clientTotal),
              internalUnitPrice: entry.internalUnitPrice, internalTotal: roundCurrency(entry.internalTotal)
            }))
          };
        }
        return null;
      }).filter(item => item && item.amount > 0)
      : [];
    const promotionDetails = Number(state.promotionSnapshotVersion) >= 1 && Array.isArray(state.promotionSnapshot)
      ? snapshotPromotions.map(item => ({ ...item, breakdown: Array.isArray(item.breakdown) ? item.breakdown : [] }))
      : calculatedPromotionDetails;
    const promotionTotal = roundCurrency(promotionDetails.reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0));
    const promotionInternalCost = roundCurrency(promotionDetails.reduce((sum, item) => sum + Math.max(0, Number(item.internalCost) || 0), 0));
    const beamPerimeter = 2 * (Number(state.length) + Number(state.width));
    const beamVol = state.beam === "yes" ? beamPerimeter * state.beamWidth * state.beamHeight : 0;
    const beamCost = beamVol * settings.beamCostPerM3, roofSale = A * Number(state.price);
    // Tipul zidăriei: pereți (implicit pentru ofertele vechi), fronton sau dimensiuni personalizate.
    const masonryType = state.masonryType || "walls";
    const masonryPerimeter = 2 * (Number(state.length) + Number(state.width));
    const masonryHeightM = Math.max(0, Number(state.masonryHeightCm) || 0) / 100;
    const masonrySegments = Array.isArray(state.masonrySegments) ? state.masonrySegments : [];
    const blockFaceArea = (Number(settings.blockLengthCm) / 100) * (Number(settings.blockHeightCm) / 100);
    const blockThickness = Number(settings.blockThicknessCm) / 100;
    const masonryGrossArea = state.masonry !== "yes" ? 0 :
      masonryType === "custom" ? masonrySegments.reduce((sum, segment) =>
        sum + Math.max(0, Number(segment.length) || 0) * Math.max(0, Number(segment.heightCm) || 0) / 100, 0) :
      masonryPerimeter * masonryHeightM;
    const masonryArea = Math.max(0, masonryGrossArea - Math.max(0, Number(state.openingsArea) || 0));
    const g = roofGeometry(state);
    const frontonCount = Number(state.slopes) === 2 ? 2 : (Number(state.slopes) === 3 ? 1 : 0);
    const frontonGrossArea = g ? frontonCount * g.halfSpan * g.rise : 0;
    const frontonArea = state.fronton === "yes" ? Math.max(0, frontonGrossArea - Math.max(0, Number(state.frontonOpeningsArea) || 0)) : 0;
    const frontonSheetArea = state.fronton === "yes" && state.frontonMaterial === "sheet" ? frontonArea : 0;
    const frontonSheetSale = frontonSheetArea * Number(state.price || 0);
    const frontonSheetMaterialCost = frontonSheetArea * Number(settings.tileCost || 0);
    const frontonSheetAccessoriesCost = frontonSheetMaterialCost * Number(settings.accessoriesPercent || 0) / 100;
    const frontonSheetLaborCost = frontonSheetArea * Number(settings.laborCost || 0);
    const frontonMasonryArea = state.fronton === "yes" && state.frontonMaterial === "masonry" ? frontonArea : 0;
    const frontonMasonryVolume = frontonMasonryArea * blockThickness;
    const frontonTheoreticalBlocks = blockFaceArea > 0 ? Math.ceil(frontonMasonryArea / blockFaceArea) : 0;
    const frontonBlockCount = frontonMasonryArea > 0 ? Math.ceil(frontonTheoreticalBlocks * (1 + Number(settings.blockWastePercent || 0) / 100)) : 0;
    const frontonBlockCost = frontonBlockCount * Math.max(0, Number(state.blockPrice) || 0);
    const frontonMasonryLaborCost = frontonMasonryVolume * Math.max(0, Number(state.masonryLaborRate) || 0);
    const frontonMasonryCost = frontonBlockCost + frontonMasonryLaborCost;
    const masonryVolume = masonryArea * blockThickness;
    const theoreticalBlocks = blockFaceArea > 0 ? Math.ceil(masonryArea / blockFaceArea) : 0;
    const blockCount = state.masonry === "yes" ? Math.ceil(theoreticalBlocks * (1 + Number(settings.blockWastePercent) / 100)) : 0;
    const blockCost = blockCount * Math.max(0, Number(state.blockPrice) || 0);
    const masonryLaborCost = masonryVolume * Math.max(0, Number(state.masonryLaborRate) || 0);
    const masonryCost = state.masonry === "yes" ? blockCost + masonryLaborCost : 0;
    const slabArea = state.slab === "yes" ? Number(state.length) * Number(state.width) : 0;
    const slabVolume = slabArea * (Math.max(0, Number(state.slabThickness) || 0) / 100);
    const concreteCost = slabVolume * Math.max(0, Number(state.concretePrice) || 0);
    const slabExtras = state.slab === "yes" ? (Math.max(0, Number(state.pumpCost) || 0) + Math.max(0, Number(state.slabOtherCost) || 0)) : 0;
    const slabCost = state.slab === "yes" ? concreteCost + slabExtras : 0;
    const baseWorkSale = state.type === "turnkey" ? roofSale : (state.type === "install" ? A * Number(state.price || 0) : A * Number(state.price || 0));
    const extraTotal = (Array.isArray(state.extraItems) ? state.extraItems : []).reduce((sum, it) => sum + Math.max(0, Number(it.price) || 0), 0);
    const grossSale = baseWorkSale + frontonSheetSale + frontonMasonryCost + beamCost + masonryCost + slabCost + extraTotal;
    const totalDeductions = soffitDeduction + woodDeduction + drainageDeduction + promotionTotal;
    const sale = Math.max(0, grossSale - totalDeductions);
    const firstPayment = state.payment === "installments" ? Math.max(0, Number(state.firstPayment) || 0) : 0;
    const financedPrincipal = Math.max(0, sale - firstPayment);
    const commission = state.payment === "installments" ? financedPrincipal * commissions(state, settings) / 100 : 0;
    const woodCostIncluded = roofIncluded && (!scopeOptionsActive || !woodExcluded) ? woodCost : 0;
    const known = tile + accessories + (roofIncluded ? labor : state.type === "install" ? A * settings.laborCost : 0) +
      consumables + woodCostIncluded + soffitMaterialCost + soffitLaborCost + drainageInternalCost + beamCost + blockCost + masonryLaborCost + frontonSheetMaterialCost + frontonSheetAccessoriesCost + frontonSheetLaborCost + frontonBlockCost + frontonMasonryLaborCost + concreteCost + slabExtras +
      (state.payer === "valmex" ? commission : 0);
    const clientTotal = sale + (state.payment === "installments" && state.payer === "client" ? commission : 0);
    const financedBalance = Math.max(0, clientTotal - firstPayment);
    const monthlyBase = state.payment === "installments" && Number(state.months) > 0 ?
      Math.floor((financedBalance / Number(state.months)) * 100) / 100 : 0;
    const lastMonthly = state.payment === "installments" ?
      Math.round((financedBalance - monthlyBase * (Number(state.months) - 1)) * 100) / 100 : 0;
    return { A, roofSale, grossSale, sale, extraTotal, totalDeductions, tile, accessories, labor, consumables, woodVol, woodCost,
      soffitArea, soffitLength, soffitMaterialCost, soffitLaborCost,
      soffitMaterialClientPrice, soffitLaborClientPrice, soffitClientRate,
      soffitMaterialUnitPrice, soffitLaborUnitPrice, soffitMaterialDeduction, soffitLaborDeduction,
      soffitDeduction, woodDeduction, drainageDeduction, drainageInternalCost, drainage,
      promotionDetails, promotionTotal, promotionInternalCost,
      beamVol, beamCost, commission, known, clientTotal, remaining: sale - known, beamPerimeter,
      masonryPerimeter, masonryGrossArea, masonryArea, masonryVolume, theoreticalBlocks, blockCount,
      blockCost, masonryLaborCost, masonryCost, frontonGrossArea, frontonArea, frontonSheetArea, frontonSheetSale,
      frontonSheetMaterialCost, frontonSheetAccessoriesCost, frontonSheetLaborCost, frontonMasonryArea,
      frontonMasonryVolume, frontonBlockCount, frontonBlockCost, frontonMasonryLaborCost, frontonMasonryCost,
      slabArea, slabVolume, concreteCost, slabExtras,
      slabCost, firstPayment, financedBalance, monthlyBase, lastMonthly };
  }
  root.VALMEX_CALC = Object.freeze({ roofGeometry, geometricArea, area, wood, eaveCladdingLength, eaveCladdingArea, drainageEstimate, drainageSystem, commissions, costs });
})(globalThis);
