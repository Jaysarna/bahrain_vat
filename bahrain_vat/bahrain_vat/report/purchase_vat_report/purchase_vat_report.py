import frappe

def execute(filters=None):
    columns = get_columns()
    data = get_data(filters)
    return columns, data


def get_columns():
    return [
        {"fieldname": "posting_date", "label": "Date", "fieldtype": "Date", "width": 100},
        {"fieldname": "voucher_no", "label": "Voucher No", "fieldtype": "Data", "width": 150},
        {"fieldname": "voucher_type", "label": "Voucher Type", "fieldtype": "Data", "width": 120},
        {"fieldname": "supplier", "label": "Supplier", "fieldtype": "Data", "width": 140},
        {"fieldname": "supplier_name", "label": "Supplier Name", "fieldtype": "Data", "width": 180},
        {"fieldname": "tax_id", "label": "Tax ID", "fieldtype": "Data", "width": 140},
        {"fieldname": "remarks", "label": "Remarks", "fieldtype": "Data", "width": 180},
        {"fieldname": "currency", "label": "Currency", "fieldtype": "Data", "width": 80},
        {"fieldname": "taxable_amount", "label": "Taxable Amount", "fieldtype": "Float", "precision": 3, "width": 140},
        {"fieldname": "vat_rate", "label": "VAT %", "fieldtype": "Float", "width": 70},
        {"fieldname": "vat_amount", "label": "VAT Amount", "fieldtype": "Float", "precision": 3, "width": 120},
        {"fieldname": "total_amount", "label": "Total Amount", "fieldtype": "Float", "precision": 3, "width": 140},
    ]


def get_data(filters):
    if not filters or not filters.get("ledger"):
        return []

    gl_entries = frappe.db.sql("""
        SELECT
            posting_date,
            voucher_no,
            voucher_type,
            SUM(debit - credit) AS vat_amount,
            account_currency
        FROM `tabGL Entry`
        WHERE
            account = %(ledger)s
            AND posting_date BETWEEN %(from_date)s AND %(to_date)s
        GROUP BY voucher_no, posting_date, voucher_type, account_currency
        ORDER BY posting_date
    """, filters, as_dict=True)

    data = []

    for gl in gl_entries:

        supplier = supplier_name = tax_id = remarks = None
        taxable_amount = 0
        vat_rate = 10  # default VAT %

        # 🔹 If linked with Purchase Invoice
        if gl.voucher_type == "Purchase Invoice":
            pi = frappe.db.get_value(
                "Purchase Invoice",
                gl.voucher_no,
                [
                    "supplier",
                    "supplier_name",
                    "tax_id",
                    "remarks",
                    "net_total",
                    "total_taxes_and_charges"
                ],
                as_dict=True
            )

            if pi:
                supplier = pi.supplier
                supplier_name = pi.supplier_name
                tax_id = pi.tax_id
                remarks = pi.remarks
                taxable_amount = pi.net_total or 0

                # VAT rate from tax table (optional)
                vat_row = frappe.db.sql("""
                    SELECT rate
                    FROM `tabPurchase Taxes and Charges`
                    WHERE parent = %s
                    ORDER BY idx ASC
                    LIMIT 1
                """, gl.voucher_no, as_dict=True)

                if vat_row and vat_row[0].rate is not None:
                    vat_rate = vat_row[0].rate

        vat_amount = gl.vat_amount or 0
        total_amount = taxable_amount + vat_amount

        data.append({
            "posting_date": gl.posting_date,
            "voucher_no": gl.voucher_no,
            "voucher_type": gl.voucher_type,
            "supplier": supplier,
            "supplier_name": supplier_name,
            "tax_id": tax_id,
            "remarks": remarks or gl.voucher_type,
            "currency": gl.account_currency,
            "taxable_amount": taxable_amount,
            "vat_rate": vat_rate,
            "vat_amount": vat_amount,
            "total_amount": total_amount,
        })

    return data
