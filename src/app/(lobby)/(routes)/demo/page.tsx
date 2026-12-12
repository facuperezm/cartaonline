import { ProductList } from '@/app/(lobby)/_components/product-list'

const dishes = [
  ['Cafetería', 'Espresso', 'Doble, grano de Brasil', 2500],
  ['Cafetería', 'Cortado', 'Espresso con un toque de leche', 3100],
  ['Cafetería', 'Flat white', 'Doble espresso y leche sedosa', 4200],
  ['Panadería', 'Medialuna', 'De manteca, con almíbar', 1800],
  ['Panadería', 'Roll de canela', 'Glaseado de naranja', 3800],
  ['Brunch', 'Tostón de palta', 'Pan de masa madre, tomate y limón', 9700],
  ['Brunch', 'Huevos revueltos', 'Con panceta crocante y tostadas', 8900],
  ['Bebidas', 'Limonada', 'Con menta y jengibre', 4500],
] as const

export default function Demo() {
  return (
    <main>
      <ProductList
        demo
        store={{
          name: 'Casa Oliva',
          description: 'Café de barrio · Panadería artesanal',
          address: 'Güemes',
          cityName: 'Córdoba',
          phone: '',
          theme: 'editorial',
          logo: null,
          banner: null,
          products: dishes.map(([category, name, description, price]) => ({
            id: name,
            name,
            category,
            description,
            price,
            photoUrl: null,
            available: name !== 'Roll de canela',
            dietary: name === 'Tostón de palta' ? 'Vegano' : null,
          })),
        }}
      />
    </main>
  )
}
