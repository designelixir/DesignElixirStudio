'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/app/utils/supabase/client';
import { Invoice } from '@/types/globalTypes';
import InvoiceList from './InvoiceList';
import UninvoicedProjects from './UninvoicedProjects';
import InvoicesSummary from './InvoicesSummary';
import Tabs from '@/app/components/Tabs';
import Link from 'next/link';

export default function InvoicesPage() {


  return (
    <section className="basic-padding full-width">
      <div style={{ marginBottom: '20px' }}>
        <div className='flex-center-spacebetween full-width'>
        
          <Link href="/projects" className="no-link-styling"><h1 className='no-text-spacing'>Invoices</h1></Link>
        
          <Link href="/invoices/create">
            <button>Create Invoice</button>
          </Link>
        
      </div>
      </div>
      {/* Paid this year, and what's still owed after partial payments */}
      <InvoicesSummary />
      <Tabs
        tabs={[
          { name: 'Invoices', content: <InvoiceList /> },
          // Projects with tracked time that isn't on an invoice yet
          { name: 'Uninvoiced Hours', content: <UninvoicedProjects /> },
        ]}
      />
    </section>
  );
}