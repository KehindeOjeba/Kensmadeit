import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import type { Prisma } from '@prisma/client'

export async function GET(request: NextRequest) {
  try {
    // Test connection
    await prisma.$queryRaw`SELECT 1`
    
    const searchParams = request.nextUrl.searchParams
    const categorySlug = searchParams.get('category')
    const search = searchParams.get('search')
    const slug = searchParams.get('slug')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '12')
    const sort = searchParams.get('sort') || 'newest'

    const skip = (page - 1) * limit

    
    const where: Prisma.ProductWhereInput = { isActive: true }

    if (categorySlug) {
      where.category = { slug: categorySlug }
    }

    if (slug) {
      where.slug = slug
    } else if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { tags: { has: search } },
      ]
    }

    
    let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: 'desc' }
    switch (sort) {
      case 'price-low':
        orderBy = { price: 'asc' }
        break
      case 'price-high':
        orderBy = { price: 'desc' }
        break
      case 'name-asc':
        orderBy = { name: 'asc' }
        break
      case 'name-desc':
        orderBy = { name: 'desc' }
        break
      default:
        orderBy = { createdAt: 'desc' }
    }

    // total count for pagination
    const total = await prisma.product.count({ where })

    // Only select the fields needed for listing to avoid transferring large blobs
    const products = await prisma.product.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        comparePrice: true,
        stock: true,
        images: true,
        categoryId: true,
        createdAt: true,
        _count: {
          select: { reviews: true },
        },
      },
    })

    // Avoid N+1 by aggregating reviews for all returned products in one query
    const productIds = products.map((p) => p.id)
    const ratings =
      productIds.length > 0
        ? await prisma.review.groupBy({
            by: ['productId'],
            where: { productId: { in: productIds }, isApproved: true },
            _avg: { rating: true },
            _count: { _all: true },
          })
        : []

    const ratingsByProduct: Record<string, { avg?: number | null; count: number }> = {}
    ratings.forEach((r) => {
      ratingsByProduct[r.productId] = { avg: r._avg.rating ?? null, count: r._count._all }
    })

    // Attach avgRating and reviewCount to products
    const productsWithRating = products.map((p) => ({
      ...p,
      avgRating: ratingsByProduct[p.id]?.avg ?? 0,
      reviewCount: ratingsByProduct[p.id]?.count ?? 0,
    }))

    return NextResponse.json(
      {
        products: productsWithRating,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      {
        headers: {
          // Allow short CDN caching, keep data reasonably fresh
          'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=30',
        },
      }
    )
  } catch (error) {
    console.error('Failed to fetch products:', error)
    return NextResponse.json(
      { error: 'Failed to fetch products' },
      { status: 500 }
    )
  }
}
