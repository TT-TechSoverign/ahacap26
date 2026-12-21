'use client';

import React, { createContext, useContext } from 'react';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { Product } from '@/types/inventory';

const CheckoutCatalogContext = createContext<Product[]>(INITIAL_CATALOG_PRODUCTS);

export function CheckoutCatalogProvider({
    products,
    children,
}: {
    products: Product[];
    children: React.ReactNode;
}) {
    return (
        <CheckoutCatalogContext.Provider
            value={Array.isArray(products) && products.length > 0 ? products : INITIAL_CATALOG_PRODUCTS}
        >
            {children}
        </CheckoutCatalogContext.Provider>
    );
}

export function useCheckoutServerCatalog(): Product[] {
    return useContext(CheckoutCatalogContext);
}
