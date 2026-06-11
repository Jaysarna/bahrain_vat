import frappe

def execute(filters=None):
    columns = get_columns()
    data = get_data(filters)
    return columns, data

def get_columns():
    columns = [
        {"fieldname": "posting_date", "label": "Date", "fieldtype": "Date", "width": 120},
        {"fieldname": "name", "label": "Invoice Number", "fieldtype": "Data", "width": 140},
        {"fieldname": "customer", "label": "Customer", "fieldtype": "Data", "width": 120},
        {"fieldname": "customer_name", "label": "Customer Name", "fieldtype": "Data", "width": 180},
        {"fieldname": "tax_id", "label": "Tax ID", "fieldtype": "Data", "width": 180},
        {"fieldname": "remarks", "label": "Description", "fieldtype": "Data", "width": 150},
        {"fieldname": "currency", "label": "Currency", "fieldtype": "Data", "width": 90},
        {"fieldname": "total", "label": "Taxable Amount", "fieldtype": "Float", "width": 150, "precision": 3},
        {"fieldname": "rate", "label": "Rate", "fieldtype": "Data", "width": 90},
        {"fieldname": "vat_amount", "label": "Vat Amount", "fieldtype": "Float", "width": 150, "precision": 3},
        {"fieldname": "grand_total", "label": "Total Amount", "fieldtype": "Float", "width": 180, "precision": 3},
    ]
    return columns

def get_data(filters):
    if not filters or not filters.get("ledger"):
        return []

    gl_entries = frappe.db.sql("""
        SELECT
            gl.posting_date,
            gl.voucher_no,
            SUM(gl.credit) AS vat_amount,
            gl.account_currency
        FROM `tabGL Entry` gl
        INNER JOIN `tabSales Invoice` si
            ON si.name = gl.voucher_no AND si.docstatus = 1
        WHERE
            gl.voucher_type = 'Sales Invoice'
            AND gl.account = %(ledger)s
            AND gl.posting_date BETWEEN %(from_date)s AND %(to_date)s
        GROUP BY gl.voucher_no, gl.posting_date, gl.account_currency
        ORDER BY gl.posting_date
    """, filters, as_dict=True)

    data = []

    for gl in gl_entries:
        si = frappe.db.get_value(
            "Sales Invoice",
            gl.voucher_no,
            [
                "customer",
                "customer_name",
                "tax_id",
                # "custom_reference",
                "net_total"
            ],
            as_dict=True
        )

        if not si:
            continue

        data.append({
            "posting_date": gl.posting_date,
            "name": gl.voucher_no,
            "customer": si.customer,
            "customer_name": si.customer_name,
            "tax_id": si.tax_id,
            # "remarks": si.custom_reference,
            "currency": gl.account_currency,
            "total": si.net_total,
            "rate": 10,
            "vat_amount": gl.vat_amount,
            "grand_total": (si.net_total or 0) + (gl.vat_amount or 0),
        })

    return data
