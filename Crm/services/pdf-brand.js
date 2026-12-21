/* VALMEX PDF brand asset and shared A4 document header. */
(function (global) {
  "use strict";

  const ICON_DATA = "data:image/png;base64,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";
  const ICON_SRC = "/favicon-96x96.png?v=20261211-pdf-brand4";
  const ICON_SIZE = "14mm";

  global.VALMEX_PDF_ICON_DATA = ICON_DATA;
  global.VALMEX_PDF_BRAND_SRC = ICON_SRC;

  /* Standard header: logo at 10 mm from the top and left page edges.
     The containing A4 document must use 10 mm top/left page padding. */
  global.VALMEX_PDF_BRAND_HEADER = function () {
    return '<header data-valmex-pdf-brand="1" style="box-sizing:border-box;width:100%;min-height:14mm;display:flex;align-items:center;gap:3mm;padding:0 0 3mm;margin:0 0 5mm;border-bottom:2px solid #e30613;background:#fff;color:#202124;font-family:Arial,Helvetica,sans-serif">' +
      '<img data-valmex-pdf-icon="1" src="' + ICON_SRC + '" alt="VALMEX" style="display:block;width:' + ICON_SIZE + ';height:' + ICON_SIZE + ';object-fit:contain;flex:0 0 ' + ICON_SIZE + '">' +
      '<div style="display:flex;flex-direction:column;justify-content:center;min-width:0">' +
        '<div style="font-size:22px;line-height:1.1;font-weight:900;letter-spacing:-.4px;color:#171717">VAL<span style="color:#e30613">MEX</span></div>' +
        '<div style="font-size:9px;line-height:1.4;letter-spacing:.7px;color:#686868">ACOPERIȘURI · FAȚADE · LUCRĂRI EXTERIOARE</div>' +
      '</div>' +
      '<div style="margin-left:auto;text-align:right;font-size:9px;line-height:1.5;color:#555;white-space:nowrap">valmex.md<br>+373 780 26212<br>Valmex.md@gmail.com</div>' +
    '</header>';
  };

  /* Shared VALMEX PDF page standard: A4 portrait, consistent margins and typography. */
  global.VALMEX_PDF_STANDARD = Object.freeze({
    page: "A4", orientation: "portrait", widthPx: 794, safeMarginMm: 10,
    fontFamily: "Arial,Helvetica,sans-serif", ink: "#20242a", red: "#e30613", line: "#e5e7eb"
  });
  global.VALMEX_PDF_STANDARD_OPTIONS = function (filename) {
    return {
      margin: 0, filename: filename || "VALMEX.pdf",
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", logging: false, windowWidth: 794, imageTimeout: 15000, scrollX: 0, scrollY: 0 },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait", compress: true },
      pagebreak: { mode: ["css", "legacy"] }
    };
  };
  global.VALMEX_PDF_APPLY_STANDARD = function (root) {
    if (!root) throw new Error("Containerul PDF VALMEX nu este disponibil.");
    root.style.boxSizing = "border-box"; root.style.width = "794px"; root.style.maxWidth = "794px";
    root.style.margin = "0 auto"; root.style.background = "#fff"; root.style.color = "#20242a";
    root.style.fontFamily = "Arial,Helvetica,sans-serif";
    root.querySelectorAll("[data-valmex-pdf-keep], table tr, footer").forEach(function (node) {
      node.style.breakInside = "avoid"; node.style.pageBreakInside = "avoid";
    });
    return root;
  };

  /* The same VALMEX masthead and footer are drawn on every generated A4 page. */
  global.VALMEX_PDF_DRAW_PAGE_CHROME = function (pdf, pageNumber, pageCount) {
    if (!pdf) throw new Error("Motorul PDF VALMEX nu este disponibil.");
    const left = 10, right = 200, ink = [23, 23, 23], muted = [102, 102, 102], red = [227, 6, 19], line = [220, 223, 228];
    try { pdf.addImage(ICON_DATA, "PNG", left, 9.5, 15, 15); } catch (e) { console.warn("Iconul VALMEX nu a putut fi inserat în antet:", e); }
    pdf.setTextColor(...ink); pdf.setFont("helvetica", "bold"); pdf.setFontSize(16);
    pdf.text("VAL", left + 17, 16.2);
    const valWidth = pdf.getTextWidth("VAL");
    pdf.setTextColor(...red); pdf.text("MEX", left + 17 + valWidth, 16.2);
    /* jsPDF's built-in Helvetica font does not contain the Romanian Ș/Ț/Ă/Â/Î glyphs.
       Render only the brand tagline with the browser's Unicode font stack, then place
       the resulting transparent PNG in the PDF. This preserves the exact Romanian text
       while the rest of the masthead remains crisp vector text. */
    const tagline = "ACOPERIȘURI · FAȚADE · LUCRĂRI EXTERIOARE";
    const taglineScale = 4;
    const taglineFont = '9px Arial, "Noto Sans", "DejaVu Sans", sans-serif';
    const measureCanvas = document.createElement("canvas");
    const measureContext = measureCanvas.getContext("2d");
    if (!measureContext) throw new Error("Nu s-a putut inițializa randarea Unicode pentru antetul VALMEX.");
    measureContext.font = taglineFont;
    const letterSpacing = 0.7;
    const characters = Array.from(tagline);
    const textWidth = characters.reduce(function (width, character) {
      return width + measureContext.measureText(character).width;
    }, 0) + Math.max(0, characters.length - 1) * letterSpacing;
    const logicalWidth = Math.ceil(textWidth + 2);
    const taglineCanvas = document.createElement("canvas");
    taglineCanvas.width = logicalWidth * taglineScale;
    taglineCanvas.height = 16 * taglineScale;
    const taglineContext = taglineCanvas.getContext("2d");
    if (!taglineContext) throw new Error("Nu s-a putut crea imaginea Unicode pentru sloganul VALMEX.");
    taglineContext.scale(taglineScale, taglineScale);
    taglineContext.font = taglineFont;
    taglineContext.fillStyle = "rgb(102, 102, 102)";
    taglineContext.textBaseline = "alphabetic";
    let taglineX = 1;
    characters.forEach(function (character) {
      taglineContext.fillText(character, taglineX, 11);
      taglineX += taglineContext.measureText(character).width + letterSpacing;
    });
    const taglinePng = taglineCanvas.toDataURL("image/png");
    const taglineWidthMm = logicalWidth * 210 / 794;
    pdf.addImage(taglinePng, "PNG", left + 17, 20.0, taglineWidthMm, 4.2);
    taglineCanvas.width = 1; taglineCanvas.height = 1;
    measureCanvas.width = 1; measureCanvas.height = 1;
    pdf.setTextColor(...muted); pdf.setFont("helvetica", "normal"); pdf.setFontSize(7.2);
    pdf.text("valmex.md", right, 10.8, { align: "right" });
    pdf.text("+373 780 26212", right, 17.0, { align: "right" });
    pdf.text("Valmex.md@gmail.com", right, 23.2, { align: "right" });
    pdf.setDrawColor(...red); pdf.setLineWidth(0.65); pdf.line(left, 30.5, right, 30.5);
    pdf.setDrawColor(...line); pdf.setLineWidth(0.25); pdf.line(left, 285, right, 285);
    pdf.setTextColor(...muted); pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.8);
    pdf.text("VALMEX.MD · +373 780 26212 · Valmex.md@gmail.com", left, 290);
    pdf.text("Pagina " + pageNumber + " / " + pageCount, right, 290, { align: "right" });
  };

  /* Split long content into A4 body areas without slicing through table rows where possible.
     When a page begins inside a table, the table's thead is repeated at the top. */
  global.VALMEX_PDF_SPLIT_CANVAS = function (canvas, root, pageBodyHeightMm) {
    if (!canvas || !root) throw new Error("Randarea PDF VALMEX nu este disponibilă.");
    const pageHeight = Math.max(100, Math.ceil(canvas.width * (Number(pageBodyHeightMm) || 240) / 210));
    const rect = root.getBoundingClientRect();
    const scale = canvas.width / Math.max(1, rect.width || 794);
    const breakpoints = [];
    const addBreakpoint = function (y) {
      const value = Math.round(Number(y) * scale);
      if (value > 2 && value < canvas.height - 2) breakpoints.push(value);
    };
    /* Record both edges of blocks. If a paragraph or table row cannot fit at the
       bottom of a page, the next page starts before that block instead of cutting it. */
    root.querySelectorAll("tr,[data-valmex-pdf-keep],h1,h2,h3,p,.signature,footer").forEach(function (node) {
      const r = node.getBoundingClientRect();
      addBreakpoint(r.top - rect.top);
      addBreakpoint(r.bottom - rect.top);
    });
    const tables = Array.from(root.querySelectorAll("table")).map(function (table) {
      const tableRect = table.getBoundingClientRect();
      const head = table.querySelector("thead");
      if (!head) return null;
      const headRect = head.getBoundingClientRect();
      return {
        top: Math.round((tableRect.top - rect.top) * scale),
        bottom: Math.round((tableRect.bottom - rect.top) * scale),
        left: Math.round((tableRect.left - rect.left) * scale),
        width: Math.max(1, Math.round(tableRect.width * scale)),
        headTop: Math.round((headRect.top - rect.top) * scale),
        headHeight: Math.max(1, Math.round(headRect.height * scale))
      };
    }).filter(Boolean);
    const pages = [];
    let sourceY = 0, guard = 0;
    while (sourceY < canvas.height - 2 && guard++ < 100) {
      const activeTable = tables.find(function (table) {
        return sourceY > table.headTop + table.headHeight * 0.75 && sourceY < table.bottom - 2;
      });
      const repeatedHeadHeight = activeTable ? Math.min(activeTable.headHeight, Math.floor(pageHeight * 0.18)) : 0;
      const available = Math.max(100, pageHeight - repeatedHeadHeight);
      const nominalEnd = Math.min(canvas.height, sourceY + available);
      let endY = nominalEnd;
      if (nominalEnd < canvas.height) {
        const lowerBound = sourceY + available * 0.62;
        const safe = breakpoints.filter(function (y) { return y >= lowerBound && y <= nominalEnd; });
        if (safe.length) endY = Math.max.apply(null, safe);
      }
      if (endY <= sourceY + 2) endY = nominalEnd;
      const bodyHeight = Math.max(1, endY - sourceY);
      const page = document.createElement("canvas");
      page.width = canvas.width;
      page.height = repeatedHeadHeight + bodyHeight;
      const ctx = page.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, page.width, page.height);
      if (activeTable && repeatedHeadHeight > 0) {
        ctx.drawImage(canvas, activeTable.left, activeTable.headTop, activeTable.width, activeTable.headHeight,
          activeTable.left, 0, activeTable.width, repeatedHeadHeight);
      }
      ctx.drawImage(canvas, 0, sourceY, canvas.width, bodyHeight, 0, repeatedHeadHeight, canvas.width, bodyHeight);
      pages.push(page);
      sourceY = endY;
    }
    if (guard >= 100) throw new Error("Paginarea PDF a depășit limita de siguranță.");
    return pages;
  };

  /* Progressive compaction preserves the A4 masthead; body copy never drops below 7.5 pt. */
  global.VALMEX_PDF_COMPACT_CONTENT = function (root, maximumHeight, options) {
    if (!root) throw new Error("Conținutul PDF VALMEX lipsește.");
    const levels = [
      { body: "10px", table: "9.5px", cell: "5px", paragraph: "4px 0", row: "5px 2px", heading: "16px" },
      { body: "9.5px", table: "9px", cell: "4px", paragraph: "3px 0", row: "4px 2px", heading: "15px" },
      { body: "9px", table: "8.5px", cell: "3px", paragraph: "2px 0", row: "3px 2px", heading: "14px" },
      { body: "8.5px", table: "8px", cell: "2.5px", paragraph: "2px 0", row: "2.5px 2px", heading: "13px" }
    ];
    const max = Number(maximumHeight) || 0;
    const startLevel = Math.max(0, Math.min(levels.length - 1, Number(options && options.startLevel) || 0));
    let style = root.querySelector(":scope > style[data-valmex-pdf-compact]");
    if (!style) {
      style = root.ownerDocument.createElement("style");
      style.setAttribute("data-valmex-pdf-compact", "1");
      root.insertBefore(style, root.firstChild);
    }
    let fit = false, appliedLevel = startLevel;
    for (let i = startLevel; i < levels.length; i++) {
      const v = levels[i]; appliedLevel = i;
      style.textContent =
        ".pdf-sheet,.warranty-page,.document-page{font-size:" + v.body + "!important;line-height:1.22!important}" +
        ".pdf-sheet table,.warranty-page table,.document-page table{font-size:" + v.table + "!important;line-height:1.15!important}" +
        ".pdf-sheet th,.pdf-sheet td,.warranty-page th,.warranty-page td,.document-page th,.document-page td{padding:" + v.cell + "!important;line-height:1.15!important}" +
        ".pdf-sheet p,.warranty-page p,.document-page p{font-size:max(7.5px," + v.body + ")!important;line-height:1.22!important;margin:" + v.paragraph + "!important}" +
        ".pdf-sheet .sumrow,.document-page .sumrow{font-size:" + v.body + "!important;padding:" + v.row + "!important;line-height:1.15!important}" +
        ".pdf-sheet h1,.warranty-page h1,.document-page h1{font-size:" + v.heading + "!important;line-height:1.15!important}" +
        ".pdf-sheet h2,.warranty-page h2,.document-page h2{font-size:12px!important;line-height:1.15!important;margin:4px 0!important}" +
        ".pdf-sheet h3,.warranty-page h3,.document-page h3{font-size:9px!important;line-height:1.15!important;margin:3px 0 2px!important}" +
        "table tr,[data-valmex-pdf-keep],.signature,footer{break-inside:avoid!important;page-break-inside:avoid!important}";
      void root.offsetHeight;
      if (!max || root.scrollHeight <= max + 2) { fit = true; break; }
    }
    return { fit, level: appliedLevel, height: root.scrollHeight, maximumHeight: max };
  };

  /* Render an ordinary CRM HTML document with shared A4 chrome, safe page splits and repeated table headers. */
  global.VALMEX_PDF_RENDER_ELEMENT = async function (source, filename, options) {
    if (!source) throw new Error("Conținutul documentului PDF lipsește.");
    if (typeof global.html2canvas !== "function" || !global.jspdf || typeof global.jspdf.jsPDF !== "function") {
      throw new Error("Bibliotecile de generare PDF nu sunt încărcate.");
    }
    const pageBodyHeightMm = 240;
    const bodyLimit = Math.round(1123 * pageBodyHeightMm / 297);
    const holder = document.createElement("div");
    holder.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;max-width:794px;margin:0;padding:0;background:#fff;color:#202124;z-index:2147483646;pointer-events:none;overflow:visible";
    document.body.appendChild(holder);
    const sourceSections = source.matches && source.matches(".pdf-sheet")
      ? [source]
      : Array.from(source.querySelectorAll ? source.querySelectorAll(".pdf-sheet") : []);
    const inputs = sourceSections.length ? sourceSections : [source];
    const pageParts = [];
    const hasInk = function (canvas) {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return false;
      const sample = document.createElement("canvas");
      sample.width = 96; sample.height = 128;
      const sampleCtx = sample.getContext("2d", { willReadFrequently: true });
      if (!sampleCtx) return false;
      sampleCtx.fillStyle = "#fff";
      sampleCtx.fillRect(0, 0, sample.width, sample.height);
      sampleCtx.drawImage(canvas, 0, 0, sample.width, sample.height);
      const pixels = sampleCtx.getImageData(0, 0, sample.width, sample.height).data;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] > 0 && (pixels[i] < 242 || pixels[i + 1] < 242 || pixels[i + 2] < 242)) {
          sample.width = 1; sample.height = 1;
          return true;
        }
      }
      sample.width = 1; sample.height = 1;
      return false;
    };
    try {
      for (let sectionIndex = 0; sectionIndex < inputs.length; sectionIndex++) {
        const clone = inputs[sectionIndex].cloneNode(true);
        if (clone.matches && clone.matches("[data-valmex-pdf-brand],footer")) clone.remove();
        clone.querySelectorAll("[data-valmex-pdf-brand],footer").forEach(function (node) { node.remove(); });
        clone.classList.add("pdf-sheet");
        clone.style.setProperty("box-sizing", "border-box", "important");
        clone.style.setProperty("display", "block", "important");
        clone.style.setProperty("visibility", "visible", "important");
        clone.style.setProperty("position", "relative", "important");
        clone.style.setProperty("width", "794px", "important");
        clone.style.setProperty("max-width", "794px", "important");
        clone.style.setProperty("height", "auto", "important");
        clone.style.setProperty("min-height", "0", "important");
        clone.style.setProperty("max-height", "none", "important");
        clone.style.setProperty("margin", "0", "important");
        clone.style.setProperty("padding-top", "0", "important");
        clone.style.setProperty("overflow", "visible", "important");
        clone.style.setProperty("background", "#fff", "important");
        clone.style.setProperty("break-after", "auto", "important");
        clone.style.setProperty("page-break-after", "auto", "important");
        clone.querySelectorAll("article").forEach(function (article) {
          article.style.setProperty("height", "auto", "important");
          article.style.setProperty("min-height", "0", "important");
          article.style.setProperty("max-height", "none", "important");
          article.style.setProperty("overflow", "visible", "important");
        });
        clone.querySelectorAll("p").forEach(function (paragraph) {
          paragraph.style.setProperty("display", "block", "important");
          paragraph.style.setProperty("height", "auto", "important");
          paragraph.style.setProperty("min-height", "0", "important");
          paragraph.style.setProperty("max-height", "none", "important");
          paragraph.style.setProperty("overflow", "visible", "important");
          paragraph.style.setProperty("white-space", "normal", "important");
          paragraph.style.setProperty("-webkit-line-clamp", "unset", "important");
          paragraph.style.setProperty("text-overflow", "clip", "important");
        });
        if (/NECESAR.*MATERIALE/i.test(String(clone.querySelector("h1")?.textContent || ""))) {
          clone.classList.add("materials-sheet");
          const heading = clone.querySelector("h1");
          if (heading) {
            heading.style.setProperty("border", "0", "important");
            heading.style.setProperty("background", "transparent", "important");
            heading.style.setProperty("box-shadow", "none", "important");
            heading.style.setProperty("padding", "0", "important");
            heading.style.setProperty("margin", "0 0 10px", "important");
            heading.style.setProperty("line-height", "1.2", "important");
          }
          clone.querySelectorAll("table").forEach(function (table) {
            table.style.setProperty("width", "100%", "important");
            table.style.setProperty("table-layout", "fixed", "important");
            table.style.setProperty("font-size", "9px", "important");
            table.style.setProperty("line-height", "1.12", "important");
            const oldCols = table.querySelector("colgroup");
            if (oldCols) oldCols.remove();
            const colgroup = document.createElement("colgroup");
            [36, 8, 42, 14].forEach(function (width) {
              const col = document.createElement("col");
              col.style.width = width + "%";
              colgroup.appendChild(col);
            });
            table.insertBefore(colgroup, table.firstChild);
            table.querySelectorAll("th,td").forEach(function (cell) {
              cell.style.setProperty("padding", "3px 5px", "important");
              cell.style.setProperty("line-height", "1.12", "important");
              cell.style.setProperty("overflow-wrap", "anywhere", "important");
              cell.style.setProperty("vertical-align", "top", "important");
            });
            table.querySelectorAll("td small").forEach(function (small) {
              small.style.setProperty("font-size", "8.5px", "important");
              small.style.setProperty("line-height", "1.15", "important");
            });
          });
          clone.querySelectorAll("p").forEach(function (paragraph) {
            paragraph.style.setProperty("font-size", "8.5px", "important");
            paragraph.style.setProperty("line-height", "1.25", "important");
            paragraph.style.setProperty("margin", "5px 0 0", "important");
            paragraph.style.setProperty("overflow", "visible", "important");
            paragraph.style.setProperty("max-height", "none", "important");
          });
        }
        holder.replaceChildren(clone);
        global.VALMEX_PDF_APPLY_STANDARD(clone);
        await global.VALMEX_PDF_WAIT_FOR_IMAGES(holder);
        await new Promise(function (resolve) {
          requestAnimationFrame(function () { requestAnimationFrame(resolve); });
        });
        let heightInfo = function () {
          const rootRect = clone.getBoundingClientRect();
          let maxBottom = Math.max(
            Number(clone.scrollHeight) || 0,
            Number(clone.offsetHeight) || 0,
            Math.ceil(rootRect.height || 0)
          );
          clone.querySelectorAll("*").forEach(function (node) {
            const r = node.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) maxBottom = Math.max(maxBottom, Math.ceil(r.bottom - rootRect.top));
          });
          return maxBottom;
        };
        let cssHeight = heightInfo();
        if (cssHeight > bodyLimit && typeof global.VALMEX_PDF_COMPACT_CONTENT === "function") {
          global.VALMEX_PDF_COMPACT_CONTENT(clone, bodyLimit);
          await new Promise(function (resolve) {
            requestAnimationFrame(function () { requestAnimationFrame(resolve); });
          });
          cssHeight = heightInfo();
        }
        cssHeight = Math.max(120, cssHeight + 24);
        const canvas = await global.html2canvas(clone, {
          scale: 2, useCORS: true, allowTaint: false, backgroundColor: "#fff", logging: false,
          width: 794, height: cssHeight, windowWidth: 794, windowHeight: Math.max(600, cssHeight),
          scrollX: 0, scrollY: 0, imageTimeout: 15000
        });
        if (!canvas || canvas.width < 300 || canvas.height < 80) {
          throw new Error("Secțiunea " + (sectionIndex + 1) + " nu a putut fi randată pentru PDF.");
        }
        const slices = global.VALMEX_PDF_SPLIT_CANVAS(canvas, clone, pageBodyHeightMm);
        canvas.width = 1; canvas.height = 1;
        slices.forEach(function (slice) {
          if (hasInk(slice)) pageParts.push(slice);
          else { slice.width = 1; slice.height = 1; }
        });
        if (!pageParts.length) throw new Error("Documentul PDF nu conține pagini cu informație.");
      }
      if (!pageParts.length) throw new Error("Documentul PDF nu conține pagini cu informație.");
      const JsPDF = global.jspdf.jsPDF;
      const pdf = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
      const total = pageParts.length;
      pageParts.forEach(function (page, index) {
        if (index > 0) pdf.addPage("a4", "portrait");
        global.VALMEX_PDF_DRAW_PAGE_CHROME(pdf, index + 1, total);
        const renderedHeight = page.height * 210 / page.width;
        pdf.addImage(page.toDataURL("image/jpeg", 0.98), "JPEG", 0, 35,
          210, Math.min(pageBodyHeightMm, renderedHeight), undefined, "FAST");
        page.width = 1; page.height = 1;
      });
      const blob = pdf.output("blob");
      if (!blob || blob.size < 1500) throw new Error("PDF-ul generat este incomplet.");
      const signature = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
      if (String.fromCharCode.apply(null, signature) !== "%PDF-") throw new Error("Fișierul rezultat nu are format PDF valid.");
      return blob;
    } finally {
      holder.remove();
    }
  };

  /* Never export a PDF while a logo or another embedded image is still loading. */
  global.VALMEX_PDF_WAIT_FOR_IMAGES = async function (root) {
    if (!root || !root.querySelectorAll) throw new Error("Containerul PDF nu este disponibil.");
    const images = Array.from(root.querySelectorAll("img"));
    await Promise.all(images.map(function (img) {
      if (img.complete) {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) return Promise.resolve();
        return Promise.reject(new Error("Imaginea nu s-a încărcat: " + (img.alt || "imagine PDF")));
      }
      return new Promise(function (resolve, reject) {
        let settled = false;
        const finish = function (error) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          img.removeEventListener("load", onLoad);
          img.removeEventListener("error", onError);
          error ? reject(error) : resolve();
        };
        const onLoad = function () {
          if (img.naturalWidth > 0 && img.naturalHeight > 0) finish();
          else finish(new Error("Imaginea PDF are dimensiuni invalide: " + (img.alt || "imagine PDF")));
        };
        const onError = function () {
          finish(new Error("Imaginea PDF nu poate fi încărcată: " + (img.alt || "imagine PDF")));
        };
        const timer = setTimeout(function () {
          finish(new Error("A expirat încărcarea imaginii PDF: " + (img.alt || "imagine PDF")));
        }, 15000);
        img.addEventListener("load", onLoad, { once: true });
        img.addEventListener("error", onError, { once: true });
      });
    }));
    return true;
  };
})(window);
