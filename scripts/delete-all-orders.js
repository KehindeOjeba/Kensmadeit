const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const dbUrl = process.env.DATABASE_URL || '<not-set>';
  console.log('Using DATABASE_URL:', dbUrl.startsWith('postgres') ? dbUrl.replace(/(postgres:\/\/)([^@]+@)/, '$1***@') : dbUrl);

  const total = await prisma.order.count();
  console.log('\nOrders found:', total);

  if (total === 0) {
    console.log('No orders to delete. Exiting.');
    return;
  }

  const sample = await prisma.order.findMany({
    take: 10,
    select: { id: true, orderNumber: true, customerName: true, customerEmail: true, createdAt: true },
    orderBy: { createdAt: 'desc' }
  });
  console.log('\nSample orders (most recent):', sample);

  if (!process.env.CONFIRM_DELETE) {
    console.log('\nTo proceed with deletion, re-run this script with the environment variable CONFIRM_DELETE=1.');
    console.log('Example (PowerShell):');
    console.log('  $env:CONFIRM_DELETE="1"; node scripts/delete-all-orders.js');
    console.log('Example (bash):');
    console.log('  CONFIRM_DELETE=1 node scripts/delete-all-orders.js');
    return;
  }

  console.log('\nCONFIRM_DELETE detected — proceeding to delete all orders...');

  const deleted = await prisma.order.deleteMany({});
  console.log(`Deleted ${deleted.count} orders.`);

  const remainingItems = await prisma.orderItem.count();
  console.log('Remaining order_items count:', remainingItems);
}

main()
  .catch((e) => {
    console.error('Error during delete-all-orders:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
