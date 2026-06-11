// Copyright (c) 2025, tranqwality and contributors
// For license information, please see license.txt

frappe.ui.form.on("Vat Return Form", {
	refresh(frm) {
		// Set default tax period to current quarter if not already set
		if (!frm.doc.tax_period_from || !frm.doc.tax_period_to) {
			setDefaultTaxPeriod(frm);
		}
		// Set read-only state based on checkbox
		toggleVatFieldsReadOnly(frm);
	},
	
	onload(frm) {
		// Set default tax period on form load for new documents
		if (frm.is_new()) {
			setDefaultTaxPeriod(frm);
		}
		// Set initial read-only state
		toggleVatFieldsReadOnly(frm);
	},
	company(frm) {
		console.log("✅ company event triggered");
	    console.log("Company:", frm.doc.company);
		fetchVatAccountsFromSettings(frm);
	},
	
	tax_period_from(frm) {
		// Auto-calculate tax_period_to when from_date changes
		if (frm.doc.tax_period_from) {
			calculateTaxPeriodTo(frm);
		}
	},
	
	tax_period_to(frm) {
		// Validate date difference when to_date changes
		if (frm.doc.tax_period_from && frm.doc.tax_period_to) {
			validateTaxPeriod(frm);
		}
	},
	
	change_auto_fetched_data(frm) {
		// Toggle read-only state of VAT fields based on checkbox
		toggleVatFieldsReadOnly(frm);
	}
});

function setDefaultTaxPeriod(frm) {
	const today = new Date();
	const currentYear = today.getFullYear();
	const currentMonth = today.getMonth() + 1; // getMonth() returns 0-11, so add 1
	
	let quarterStartMonth, quarterEndMonth;
	
	// Determine quarter based on current month
	if (currentMonth >= 1 && currentMonth <= 3) {
		// Q1: Jan-Mar
		quarterStartMonth = 1;
		quarterEndMonth = 3;
	} else if (currentMonth >= 4 && currentMonth <= 6) {
		// Q2: Apr-Jun
		quarterStartMonth = 4;
		quarterEndMonth = 6;
	} else if (currentMonth >= 7 && currentMonth <= 9) {
		// Q3: Jul-Sep
		quarterStartMonth = 7;
		quarterEndMonth = 9;
	} else {
		// Q4: Oct-Dec
		quarterStartMonth = 10;
		quarterEndMonth = 12;
	}
	
	// Calculate quarter start and end dates
	const quarterStartDate = new Date(currentYear, quarterStartMonth - 1, 1);
	const quarterEndDate = new Date(currentYear, quarterEndMonth, 0); // Last day of the quarter

	// Format dates using Frappe's datetime methods
	const startDateStr = frappe.datetime.obj_to_str(quarterStartDate);
	const endDateStr = frappe.datetime.obj_to_str(quarterEndDate);

	frm.set_value('tax_period_from', startDateStr);
	frm.set_value('tax_period_to', endDateStr);
	
	// Refresh the form to ensure values are displayed
	frm.refresh_fields(['tax_period_from', 'tax_period_to']);
}

function calculateTaxPeriodTo(frm) {
	// Get the from date
	let fromDate = frappe.datetime.str_to_obj(frm.doc.tax_period_from);
	
	// Add 2 months to the from date
	let toDate = new Date(fromDate);
	toDate.setMonth(toDate.getMonth() + 2);
	
	// Get the last day of that month
	let lastDay = new Date(toDate.getFullYear(), toDate.getMonth() + 1, 0);
	
	// Format and set the tax_period_to field
	let formattedDate = frappe.datetime.obj_to_str(lastDay);
	frm.set_value('tax_period_to', formattedDate);
}

function validateTaxPeriod(frm) {
	// Get both dates
	let fromDate = frappe.datetime.str_to_obj(frm.doc.tax_period_from);
	let toDate = frappe.datetime.str_to_obj(frm.doc.tax_period_to);
	
	// Calculate difference in days
	let diffTime = toDate.getTime() - fromDate.getTime();
	let diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
	
	// Check if difference is 87 days or more
	if (diffDays < 87) {
		frappe.msgprint({
			title: __('Validation Error'),
			indicator: 'red',
			message: __('The difference between Tax Return Period From and To should be at least 87 days. Current difference: ' + diffDays + ' days.')
		});
		
		// Auto-calculate correct end date
		calculateTaxPeriodTo(frm);
	}
}

function toggleVatFieldsReadOnly(frm) {
	// List of all VAT Sales and Purchases fields
	const vatFields = [
		// VAT on Sales fields
		'standard_rated_sales_amount', 'standard_rated_sales_adjustment', 'standard_rated_sales_vat',
		'sales_gcc_amount', 'sales_gcc_adjustment', 'sales_gcc_vat',
		'sales_reverse_charge_amount', 'sales_reverse_charge_adjustment', 'sales_reverse_charge_vat',
		'zero_rated_sales_amount', 'zero_rated_sales_adjustment', 'zero_rated_sales_vat',
		'exports_amount', 'exports_adjustment', 'exports_vat',
		'exempt_sales_amount', 'exempt_sales_adjustment', 'exempt_sales_vat',
		'total_sales_amount', 'total_sales_adjustment', 'total_sales_vat',
		
		// VAT on Purchases fields
		'standard_rated_purchases_amount', 'standard_rated_purchases_adjustment', 'standard_rated_purchases_vat',
		'imports_vat_amount', 'imports_vat_adjustment', 'imports_vat_vat',
		'imports_reverse_charge_amount', 'imports_reverse_charge_adjustment', 'imports_reverse_charge_vat',
		'purchases_reverse_charge_amount', 'purchases_reverse_charge_adjustment', 'purchases_reverse_charge_vat',
		'non_registered_purchases_amount', 'non_registered_purchases_adjustment', 'non_registered_purchases_vat',
		'total_purchases_amount', 'total_purchases_adjustment', 'total_purchases_vat'
	];
	
	// Set read-only based on checkbox value
	// If checkbox is FALSE (unchecked), fields are read-only
	// If checkbox is TRUE (checked), fields are editable
	const isReadOnly = !frm.doc.change_auto_fetched_data;
	
	vatFields.forEach(fieldname => {
		frm.set_df_property(fieldname, 'read_only', isReadOnly);
	});
	
	// Refresh the fields to apply changes
	frm.refresh_fields();
}
function fetchVatAccountsFromSettings(frm) {
	frappe.call({
		method: "frappe.client.get",
		args: {
			doctype: "Bahrain VAT Setting",
			name: "Bahrain VAT Setting" // Single DocType
		},
		callback: function (r) {
			if (!r.message) return;

			let salesRows = r.message.sales_vat_ledger || [];
			let purchaseRows = r.message.purchase_vat_ledger || [];

			let salesMatch = salesRows.find(row =>
				row.company === frm.doc.company
			);

			let purchaseMatch = purchaseRows.find(row =>
				row.company === frm.doc.company
			);

			// Store internally (DocField nahi banana)
			frm.__sales_vat_account = salesMatch ? salesMatch.account : null;
			frm.__purchase_vat_account = purchaseMatch ? purchaseMatch.account : null;

			if (!frm.__sales_vat_account) {
				frappe.msgprint(__('Sales VAT Account not found in Bahrain VAT Setting'));
				return;
			}

			
		}
	});
}
