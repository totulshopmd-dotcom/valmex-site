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
    const sale = baseWorkSale + frontonSheetSale + frontonMasonryCost + beamCost + masonryCost + slabCost + extraTotal;
    const firstPayment = state.payment === "installments" ? Math.max(0, Number(state.firstPayment) || 0) : 0;
    const financedPrincipal = Math.max(0, sale - firstPayment);
    const commission = state.payment === "installments" ? financedPrincipal * commissions(state, settings) / 100 : 0;
    const known = tile + accessories + (roofIncluded ? labor : state.type === "install" ? A * settings.laborCost : 0) +
      consumables + woodCost + beamCost + blockCost + masonryLaborCost + frontonSheetMaterialCost + frontonSheetAccessoriesCost + frontonSheetLaborCost + frontonBlockCost + frontonMasonryLaborCost + concreteCost + slabExtras +
      (state.payer === "valmex" ? commission : 0);
    const clientTotal = sale + (state.payment === "installments" && state.payer === "client" ? commission : 0);
    const financedBalance = Math.max(0, clientTotal - firstPayment);
    const monthlyBase = state.payment === "installments" && Number(state.months) > 0 ?
      Math.floor((financedBalance / Number(state.months)) * 100) / 100 : 0;
    const lastMonthly = state.payment === "installments" ?
      Math.round((financedBalance - monthlyBase * (Number(state.months) - 1)) * 100) / 100 : 0;
    return { A, roofSale, sale, extraTotal, tile, accessories, labor, consumables, woodVol, woodCost,
      beamVol, beamCost, commission, known, clientTotal, remaining: sale - known, beamPerimeter,
      masonryPerimeter, masonryGrossArea, masonryArea, masonryVolume, theoreticalBlocks, blockCount,
      blockCost, masonryLaborCost, masonryCost, frontonGrossArea, frontonArea, frontonSheetArea, frontonSheetSale,
      frontonSheetMaterialCost, frontonSheetAccessoriesCost, frontonSheetLaborCost, frontonMasonryArea,
      frontonMasonryVolume, frontonBlockCount, frontonBlockCost, frontonMasonryLaborCost, frontonMasonryCost,
      slabArea, slabVolume, concreteCost, slabExtras,
      slabCost, firstPayment, financedBalance, monthlyBase, lastMonthly };
  }
  root.VALMEX_CALC = Object.freeze({ roofGeometry, geometricArea, area, wood, commissions, costs });
})(globalThis);
