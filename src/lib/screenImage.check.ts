import { fitSize, imageLink, linkFromHtml, linkFromUriList } from './screenImage'

function eq<T>(a: T, b: T, msg: string) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`)
}

eq(imageLink(' https://x.com/a.png '), 'https://x.com/a.png', 'link http')
eq(imageLink('data:image/png;base64,AAA'), 'data:image/png;base64,AAA', 'data:image')
eq(imageLink('javascript:alert(1)'), null, 'recusa javascript:')
eq(imageLink('olá mundo'), null, 'texto comum não é link')
eq(imageLink('https://x.com/a b.png'), null, 'link com espaço não vale')
eq(linkFromHtml('<div><img alt="x" src="https://a.com/i.jpg?a=1&amp;b=2"></div>'), 'https://a.com/i.jpg?a=1&b=2', 'src do html')
eq(linkFromHtml('<p>sem imagem</p>'), null, 'html sem imagem')
eq(linkFromUriList('# comentário\nhttps://a.com/i.webp\nhttps://b.com'), 'https://a.com/i.webp', 'uri-list')
eq(fitSize(4000, 2000, 1920), { w: 1920, h: 960 }, 'reduz pelo lado maior')
eq(fitSize(800, 600, 1920), { w: 800, h: 600 }, 'não aumenta')
