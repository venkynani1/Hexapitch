import ExcelJS from "exceljs";
import { NextResponse } from "next/server";

export async function xlsxResponse(name: string, sheets: { name: string; columns: string[]; rows: unknown[][] }[]) {
  const wb = new ExcelJS.Workbook();
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name);
    ws.columns = s.columns.map((h) => ({ header: h, key: h, width: Math.max(12, h.length + 4) }));
    ws.getRow(1).font = { bold: true };
    s.rows.forEach((r) => ws.addRow(r));
  }
  return new NextResponse(Buffer.from(await wb.xlsx.writeBuffer()), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="${name}.xlsx"` } });
}
