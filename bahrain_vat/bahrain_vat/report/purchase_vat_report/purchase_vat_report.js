// Copyright (c) 2025, yog and contributors
// For license information, please see license.txt

frappe.query_reports["Purchase Vat Report"] = {
    filters: [
        {
            fieldname: "period_type",
            label: __("Period Type"),
            fieldtype: "Select",
            options: ["Monthly", "Quarterly", "Yearly"],
            default: "Monthly",
            reqd: 1,
            on_change: function() {
                let period_type = frappe.query_report.get_filter_value("period_type");
                let today = frappe.datetime.get_today();
                let from_date, to_date;

                if (period_type === "Monthly") {
                    from_date = frappe.datetime.month_start(today);
                    to_date = frappe.datetime.month_end(today);
                } else if (period_type === "Quarterly") {
                    let y = frappe.datetime.add_months(today, -2).split("-")[0];
                    let m = frappe.datetime.add_months(today, -2).split("-")[1];
                    from_date = `${y}-${m}-01`;
                    to_date = frappe.datetime.month_end(today);
                } else {
                    from_date = frappe.datetime.year_start(today);
                    to_date = frappe.datetime.year_end(today);
                }

                frappe.query_report.set_filter_value("from_date", from_date);
                frappe.query_report.set_filter_value("to_date", to_date);
            }
        },
        {
            fieldname: "from_date",
            label: __("From Date"),
            fieldtype: "Date",
            reqd: 1,
            default: frappe.datetime.month_start()
        },
        {
            fieldname: "to_date",
            label: __("To Date"),
            fieldtype: "Date",
            reqd: 1,
            default: frappe.datetime.month_end()
        },
        {
            fieldname: "ledger",
            label: __("Ledger Account"),
            fieldtype: "Link",
            options: "Account",
            reqd: 1
        }
    ]
};
