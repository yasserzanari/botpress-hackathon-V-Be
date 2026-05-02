const url = process.argv[2] || 'http://localhost:8080/'

fetch(url)
  .then(async (r) => {
    const text = await r.text()
    console.log('STATUS', r.status)
    console.log('LEN', text.length)
  })
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
