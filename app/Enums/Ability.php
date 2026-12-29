<?php

namespace App\Enums;

/**
 * Daftar hak akses (ability) aplikasi.
 *
 * Setiap ability didaftarkan sebagai Gate di AppServiceProvider dan selalu
 * dievaluasi terhadap role user pada OUTLET AKTIF (bukan role global).
 */
enum Ability: string
{
    case Pos = 'pos';
    case Transactions = 'transactions';
    case VoidTransactions = 'transactions.void';
    case Cash = 'cash';
    case Customers = 'customers';
    case DeleteCustomers = 'customers.delete';
    case Barbers = 'barbers';
    case Services = 'services';
    case Products = 'products';
    case BankAccounts = 'bank-accounts';
    case PaymentMethods = 'payment-methods';
    case Discounts = 'discounts';
    case Stocks = 'stocks';
    case Expenses = 'expenses';
    case Commissions = 'commissions';              // komisi kapster: lihat yang belum dibayar, bayar, batalkan
    case Attendance = 'attendance';                // mode absen di tablet outlet
    case ManageAttendance = 'attendance.manage';    // rekap absensi & daftar wajah kapster
    case Reports = 'reports';
    case SensitiveReports = 'reports.sensitive';
    case ManageOutlets = 'manage.outlets';
    case ManageUsers = 'manage.users';
    case Settings = 'settings';
}
