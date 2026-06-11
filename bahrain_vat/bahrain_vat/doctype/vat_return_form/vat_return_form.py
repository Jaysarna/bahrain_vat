import frappe
from frappe.model.document import Document

class VatReturnForm(Document):

    def validate(self):
        if self.company and self.tax_period_from and self.tax_period_to:
            self.fetch_vat_from_gl()

    def fetch_vat_from_gl(self):

        # sales_vat_account = "2310 - VAT Payable - HTW"
        # purchase_vat_account = "1320 - VAT Receivable - HTW"

        sales_vat_account = "Vat Payable - ICT"
        purchase_vat_account = "Vat Receivable - ICT"

        # ---------------- SALES VAT (OUTPUT) ----------------
        sales_vat = frappe.db.sql("""
            SELECT
                SUM(credit - debit) AS vat_amount
            FROM `tabGL Entry`
            WHERE
                company = %s
                AND account = %s
                AND posting_date BETWEEN %s AND %s
                AND docstatus = 1
        """, (
            self.company,
            sales_vat_account,
            self.tax_period_from,
            self.tax_period_to
        ), as_dict=True)[0]

        output_vat = sales_vat.vat_amount or 0

        # ---------------- PURCHASE VAT (INPUT) ----------------
        purchase_vat = frappe.db.sql("""
            SELECT
                SUM(debit - credit) AS vat_amount
            FROM `tabGL Entry`
            WHERE
                company = %s
                AND account = %s
                AND posting_date BETWEEN %s AND %s
                AND docstatus = 1
        """, (
            self.company,
            purchase_vat_account,
            self.tax_period_from,
            self.tax_period_to
        ), as_dict=True)[0]

        input_vat = purchase_vat.vat_amount or 0

        # ---------------- SET VALUES (NBR STYLE) ----------------
        self.standard_rated_sales_vat = round(output_vat, 3)
        self.standard_rated_purchases_vat = round(input_vat, 3)

        self.net_vat_payable = round(output_vat - input_vat, 3)
