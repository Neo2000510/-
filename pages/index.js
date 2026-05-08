import { useState, useEffect } from 'react'
import { createClient } from '@supabase/supabase-js'

// 初始化Supabase客户端（使用Vercel环境变量）
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

export default function Home() {
  // 全局状态
  const [currentUser, setCurrentUser] = useState(null)
  const [currentPage, setCurrentPage] = useState('dashboard')
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  
  // 业务数据
  const [materials, setMaterials] = useState([])
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [finances, setFinances] = useState([])
  
  // 查询条件
  const [searchMat, setSearchMat] = useState({ date: '', key: '' })
  const [searchPro, setSearchPro] = useState({ date: '', key: '' })
  const [searchSale, setSearchSale] = useState({ month: '', date: '', key: '' })
  const [searchFin, setSearchFin] = useState({ month: '', date: '', type: '' })
  const [reportMonth, setReportMonth] = useState('')

  // 页面加载时检查登录状态 + 实时同步数据
  useEffect(() => {
    if (currentUser) {
      loadAllData()
      // 开启实时同步：任何数据变化自动刷新
      const channels = [
        supabase.channel('materials').on('*', () => loadAllData()).subscribe(),
        supabase.channel('products').on('*', () => loadAllData()).subscribe(),
        supabase.channel('sales').on('*', () => loadAllData()).subscribe(),
        supabase.channel('finances').on('*', () => loadAllData()).subscribe()
      ]
      return () => channels.forEach(c => c.unsubscribe())
    }
  }, [currentUser])

  // 加载所有数据
  const loadAllData = async () => {
    const [matRes, proRes, saleRes, finRes] = await Promise.all([
      supabase.from('materials').select('*').order('date', { ascending: false }),
      supabase.from('products').select('*').order('date', { ascending: false }),
      supabase.from('sales').select('*').order('date', { ascending: false }),
      supabase.from('finances').select('*').order('date', { ascending: false })
    ])
    setMaterials(matRes.data || [])
    setProducts(proRes.data || [])
    setSales(saleRes.data || [])
    setFinances(finRes.data || [])
  }

  // 登录
  const handleLogin = async () => {
    const { data } = await supabase
      .from('users')
      .select('*')
      .eq('username', loginForm.username)
      .eq('password', loginForm.password)
      .single()
    if (data) setCurrentUser(data)
    else alert('账号或密码错误！')
  }

  // 退出登录
  const handleLogout = () => {
    if (confirm('确定要退出吗？')) {
      setCurrentUser(null)
      setLoginForm({ username: '', password: '' })
    }
  }

  // 新增原料
  const addMaterial = async () => {
    const date = prompt('日期(yyyy-MM-dd)', new Date().toISOString().split('T')[0])
    const name = prompt('原料名称')
    const spec = prompt('规格')
    const type = confirm('确定为【入库】？取消为【出库】') ? 'in' : 'out'
    const qty = Number(prompt('数量'))
    const price = Number(prompt('单价'))
    const operator = prompt('经手人')
    const remark = prompt('备注(可不填)', '')

    if (!date || !name || !spec || !qty || !price || !operator) {
      return alert('必填项不能为空！')
    }

    await supabase.from('materials').insert([{ date, name, spec, type, qty, price, operator, remark }])
    alert('保存成功！')
  }

  // 新增成品
  const addProduct = async () => {
    const date = prompt('日期(yyyy-MM-dd)', new Date().toISOString().split('T')[0])
    const name = prompt('成品名称')
    const spec = prompt('规格')
    const type = confirm('确定为【入库】？取消为【出库】') ? 'in' : 'out'
    const qty = Number(prompt('数量'))
    const price = Number(prompt('单价'))
    const orderNo = prompt('关联订单号(可不填)', '')
    const operator = prompt('经手人')

    if (!date || !name || !spec || !qty || !price || !operator) {
      return alert('必填项不能为空！')
    }

    await supabase.from('products').insert([{ date, name, spec, type, qty, price, order_no: orderNo, operator }])
    alert('保存成功！')
  }

  // 新增销售
  const addSale = async () => {
    const now = new Date()
    const orderNo = `ORD-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}-${Math.floor(Math.random()*999)}`
    const date = prompt('订单日期', new Date().toISOString().split('T')[0])
    const customer = prompt('客户名称')
    const product = prompt('产品名称')
    const qty = Number(prompt('数量'))
    const amount = Number(prompt('订单总金额'))
    const status = confirm('订单是否已完成？') ? '完成' : '进行中'

    if (!date || !customer || !product || !qty || !amount) {
      return alert('必填项不能为空！')
    }

    await supabase.from('sales').insert([{ order_no: orderNo, date, customer, product, qty, amount, status }])
    alert(`订单创建成功！订单号：${orderNo}`)
  }

  // 新增财务
  const addFinance = async () => {
    const date = prompt('日期(yyyy-MM-dd)', new Date().toISOString().split('T')[0])
    const ftype = confirm('选择【收入】？取消为【支出】') ? '收入' : '支出'
    const item = prompt('收支项目名称')
    const orderNo = prompt('关联单号(可不填)', '')
    const money = Number(prompt('金额'))
    const remark = prompt('备注(可不填)', '')

    if (!date || !item || !money) {
      return alert('必填项不能为空！')
    }

    // 计算结余
    let balance = 0
    if (finances.length > 0) {
      balance = Number(finances[0].balance)
    }
    balance = ftype === '收入' ? balance + money : balance - money

    await supabase.from('finances').insert([{ date, ftype, item, order_no: orderNo, money, balance, remark }])
    alert('收支记录保存成功！')
  }

  // 删除数据（仅管理员）
  const deleteItem = async (table, id) => {
    if (currentUser.role !== 'admin') {
      return alert('您没有删除权限！')
    }
    if (confirm('确定要删除这条记录吗？')) {
      await supabase.from(table).delete().eq('id', id)
      alert('删除成功！')
    }
  }

  // 导出CSV
  const exportCSV = (data, title) => {
    if (data.length === 0) return alert('暂无数据可导出！')
    const keys = Object.keys(data[0])
    const header = keys.join(',')
    const rows = data.map(item => keys.map(k => `"${item[k] || ''}"`).join(','))
    const csv = '\uFEFF' + header + '\n' + rows.join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // 计算月度报表
  const calcReport = () => {
    if (!reportMonth) return alert('请选择月份！')
    const m = reportMonth
    const saleData = sales.filter(x => x.date.startsWith(m))
    const matIn = materials.filter(x => x.date.startsWith(m) && x.type === 'in').reduce((s, i) => s + Number(i.qty), 0)
    const matOut = materials.filter(x => x.date.startsWith(m) && x.type === 'out').reduce((s, i) => s + Number(i.qty), 0)
    const proIn = products.filter(x => x.date.startsWith(m) && x.type === 'in').reduce((s, i) => s + Number(i.qty), 0)
    const proOut = products.filter(x => x.date.startsWith(m) && x.type === 'out').reduce((s, i) => s + Number(i.qty), 0)
    const finIn = finances.filter(x => x.date.startsWith(m) && x.ftype === '收入').reduce((s, i) => s + Number(i.money), 0)
    const finOut = finances.filter(x => x.date.startsWith(m) && x.ftype === '支出').reduce((s, i) => s + Number(i.money), 0)

    alert(`
【${m} 月度报表】
销售订单：${saleData.length} 单，总金额 ¥${saleData.reduce((s,i)=>s+Number(i.amount),0).toFixed(2)}
原料入库：${matIn}，出库：${matOut}
成品入库：${proIn}，出库：${proOut}
财务收入：¥${finIn.toFixed(2)}，支出：¥${finOut.toFixed(2)}，结余：¥${(finIn-finOut).toFixed(2)}
    `)
  }

  // 备份数据
  const backupData = () => {
    const data = { materials, products, sales, finances, backupTime: new Date().toISOString() }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `工厂系统备份_${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
    alert('备份成功！请保存到本地硬盘，防止数据丢失。')
  }

  // ========== 渲染部分 ==========
  // 1. 登录页面
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
          <h2 className="text-2xl font-bold text-center mb-6 text-blue-600">工厂管理系统</h2>
          <div className="mb-4">
            <label className="block mb-1 text-gray-700">账号</label>
            <input
              type="text"
              className="w-full border rounded px-3 py-2 outline-none focus:border-blue-500"
              value={loginForm.username}
              onChange={e => setLoginForm({ ...loginForm, username: e.target.value })}
              placeholder="请输入账号"
            />
          </div>
          <div className="mb-6">
            <label className="block mb-1 text-gray-700">密码</label>
            <input
              type="password"
              className="w-full border rounded px-3 py-2 outline-none focus:border-blue-500"
              value={loginForm.password}
              onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
              placeholder="请输入密码"
            />
          </div>
          <button
            className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 transition"
            onClick={handleLogin}
          >
            立即登录
          </button>
          <p className="text-gray-500 text-sm mt-4 text-center">
            管理员：admin / 123456<br />
            员工：user / 123456
          </p>
        </div>
      </div>
    )
  }

  // 2. 主界面
  return (
    <div className="min-h-screen bg-gray-100">
      <div className="flex flex-col md:flex-row">
        {/* 侧边栏 */}
        <aside className="w-full md:w-64 bg-white shadow-md md:h-screen overflow-y-auto">
          <div className="p-4 border-b font-bold text-lg text-center text-blue-600">
            工厂管理系统
          </div>
          <nav className="mt-2">
            {[
              { id: 'dashboard', name: '控制台', icon: 'fa-dashboard' },
              { id: 'material', name: '原料进出库', icon: 'fa-cubes' },
              { id: 'product', name: '成品库存', icon: 'fa-archive' },
              { id: 'sale', name: '销售订单', icon: 'fa-shopping-cart' },
              { id: 'finance', name: '财务收支', icon: 'fa-money' },
              { id: 'report', name: '月度报表', icon: 'fa-bar-chart' },
              ...(currentUser.role === 'admin' ? [{ id: 'backup', name: '备份与账号', icon: 'fa-save' }] : []),
              { id: 'logout', name: '退出登录', icon: 'fa-sign-out' }
            ].map(item => (
              <a
                key={item.id}
                href="#"
                className={`flex items-center px-4 py-3 hover:bg-gray-100 transition ${currentPage === item.id ? 'bg-blue-600 text-white' : ''}`}
                onClick={e => {
                  e.preventDefault()
                  if (item.id === 'logout') handleLogout()
                  else setCurrentPage(item.id)
                }}
              >
                <i className={`fa ${item.icon} mr-2`}></i>
                {item.name}
              </a>
            ))}
          </nav>
        </aside>

        {/* 主内容区 */}
        <main className="flex-1 p-4 md:p-6 overflow-y-auto">
          {/* 控制台 */}
          {currentPage === 'dashboard' && (
            <div>
              <h2 className="text-xl font-bold mb-4">数据总览</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-white p-4 rounded shadow">
                  <div className="text-gray-500 text-sm">本月销售额</div>
                  <div className="text-2xl font-bold text-blue-600">
                    ¥{sales.filter(x => x.date.startsWith(`${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}`)).reduce((s,i)=>s+Number(i.amount),0).toFixed(2)}
                  </div>
                </div>
                <div className="bg-white p-4 rounded shadow">
                  <div className="text-gray-500 text-sm">原料记录数</div>
                  <div className="text-2xl font-bold text-green-600">{materials.length}</div>
                </div>
                <div className="bg-white p-4 rounded shadow">
                  <div className="text-gray-500 text-sm">成品记录数</div>
                  <div className="text-2xl font-bold text-yellow-600">{products.length}</div>
                </div>
                <div className="bg-white p-4 rounded shadow">
                  <div className="text-gray-500 text-sm">本月结余</div>
                  <div className="text-2xl font-bold text-red-600">
                    ¥{(
                      finances.filter(x => x.date.startsWith(`${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}`) && x.ftype === '收入').reduce((s,i)=>s+Number(i.money),0) -
                      finances.filter(x => x.date.startsWith(`${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}`) && x.ftype === '支出').reduce((s,i)=>s+Number(i.money),0)
                    ).toFixed(2)}
                  </div>
                </div>
              </div>
              <div className="bg-white p-4 rounded shadow">
                <p className="text-gray-600">
                  欢迎使用工厂管理系统！<br />
                  ✅ 数据实时同步，所有人共用同一套数据<br />
                  ✅ 手机电脑都能用，有网就能访问<br />
                  ✅ 严格权限控制，员工不能删改数据
                </p>
              </div>
            </div>
          )}

          {/* 原料进出库 */}
          {currentPage === 'material' && (
            <div>
              <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
                <h2 className="text-xl font-bold">原料进出库管理</h2>
                <div className="flex gap-2 flex-wrap">
                  <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700" onClick={addMaterial}>
                    <i className="fa fa-plus mr-1"></i> 新增
                  </button>
                  <button className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700" onClick={() => exportCSV(materials, '原料进出库台账')}>
                    <i className="fa fa-download mr-1"></i> 导出
                  </button>
                </div>
              </div>
              <div className="bg-white p-4 rounded shadow mb-4">
                <div className="flex gap-3 items-center flex-wrap">
                  <input type="date" className="border rounded px-3 py-2" value={searchMat.date} onChange={e => setSearchMat({ ...searchMat, date: e.target.value })} />
                  <input type="text" className="border rounded px-3 py-2 w-48" placeholder="原料名称/规格搜索" value={searchMat.key} onChange={e => setSearchMat({ ...searchMat, key: e.target.value })} />
                  <button className="bg-blue-600 text-white px-4 py-2 rounded" onClick={() => {}}>查询</button>
                  <button className="bg-gray-600 text-white px-4 py-2 rounded" onClick={() => setSearchMat({ date: '', key: '' })}>重置</button>
                </div>
              </div>
              <div className="bg-white rounded shadow overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="p-3 text-left">日期</th>
                      <th className="p-3 text-left">原料名称</th>
                      <th className="p-3 text-left">规格</th>
                      <th className="p-3 text-left">类型</th>
                      <th className="p-3 text-right">数量</th>
                      <th className="p-3 text-right">单价</th>
                      <th className="p-3 text-right">金额</th>
                      <th className="p-3 text-left">经手人</th>
                      <th className="p-3 text-left">备注</th>
                      {currentUser.role === 'admin' && <th className="p-3 text-left">操作</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {materials.filter(x => 
                      (searchMat.date ? x.date === searchMat.date : true) &&
                      (searchMat.key ? (x.name.toLowerCase().includes(searchMat.key.toLowerCase()) || x.spec.toLowerCase().includes(searchMat.key.toLowerCase())) : true)
                    ).map(item => (
                      <tr key={item.id} className="border-b hover:bg-gray-50">
                        <td className="p-3">{item.date}</td>
                        <td className="p-3">{item.name}</td>
                        <td className="p-3">{item.spec}</td>
                        <td className="p-3">
                          <span className={`px-2 py-1 rounded text-xs ${item.type === 'in' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                            {item.type === 'in' ? '入库' : '出库'}
                          </span>
                        </td>
                        <td className="p-3 text-right">{item.qty}</td>
                        <td className="p-3 text-right">{item.price}</td>
                        <td className="p-3 text-right">{(item.qty * item.price).toFixed(2)}</td>
                        <td className="p-3">{item.operator}</td>
                        <td className="p-3">{item.remark || ''}</td>
                        {currentUser.role === 'admin' && (
                          <td className="p-3">
                            <button className="text-red-600 hover:text-red-800" onClick={() => deleteItem('materials', item.id)}>
                              <i className="fa fa-trash"></i> 删除
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 成品库存 */}
          {currentPage === 'product' && (
            <div>
              <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
                <h2 className="text-xl font-bold">成品库存管理</h2>
                <div className="flex gap-2 flex-wrap">
                  <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700" onClick={addProduct}>
                    <i className="fa fa-plus mr-1"></i> 新增
                  </button>
                  <button className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700" onClick={() => exportCSV(products, '成品库存台账')}>
                    <i className="fa fa-download mr-1"></i> 导出
                  </button>
                </div>
              </div>
              <div className="bg-white rounded shadow overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="p-3 text-left">日期</th>
                      <th className="p-3 text-left">成品名称</th>
                      <th className="p-3 text-left">规格</th>
                      <th className="p-3 text-left">类型</th>
                      <th className="p-3 text-right">数量</th>
                      <th className="p-3 text-right">单价</th>
                      <th className="p-3 text-right">金额</th>
                      <th className="p-3 text-left">关联订单号</th>
                      <th className="p-3 text-left">经手人</th>
                      {currentUser.role === 'admin' && <th className="p-3 text-left">操作</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {products.map(item => (
                      <tr key={item.id} className="border-b hover:bg-gray-50">
                        <td className="p-3">{item.date}</td>
                        <td className="p-3">{item.name}</td>
                        <td className="p-3">{item.spec}</td>
                        <td className="p-3">
                          <span className={`px-2 py-1 rounded text-xs ${item.type === 'in' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                            {item.type === 'in' ? '入库' : '出库'}
                          </span>
                        </td>
                        <td className="p-3 text-right">{item.qty}</td>
                        <td className="p-3 text-right">{item.price}</td>
                        <td className="p-3 text-right">{(item.qty * item.price).toFixed(2)}</td>
                        <td className="p-3">{item.order_no || ''}</td>
                        <td className="p-3">{item.operator}</td>
                        {currentUser.role === 'admin' && (
                          <td className="p-3">
                            <button className="text-red-600 hover:text-red-800" onClick={() => deleteItem('products', item.id)}>
                              <i className="fa fa-trash"></i> 删除
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 销售订单 */}
          {currentPage === 'sale' && (
            <div>
              <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
                <h2 className="text-xl font-bold">销售订单管理</h2>
                <div className="flex gap-2 flex-wrap">
                  <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700" onClick={addSale}>
                    <i className="fa fa-plus mr-1"></i> 新增
                  </button>
                  <button className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700" onClick={() => exportCSV(sales, '销售订单台账')}>
                    <i className="fa fa-download mr-1"></i> 导出
                  </button>
                </div>
              </div>
              <div className="bg-white rounded shadow overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="p-3 text-left">订单号</th>
                      <th className="p-3 text-left">日期</th>
                      <th className="p-3 text-left">客户名称</th>
                      <th className="p-3 text-left">产品</th>
                      <th className="p-3 text-right">数量</th>
                      <th className="p-3 text-right">金额</th>
                      <th className="p-3 text-left">状态</th>
                      {currentUser.role === 'admin' && <th className="p-3 text-left">操作</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {sales.map(item => (
                      <tr key={item.id} className="border-b hover:bg-gray-50">
                        <td className="p-3 font-mono">{item.order_no}</td>
                        <td className="p-3">{item.date}</td>
                        <td className="p-3">{item.customer}</td>
                        <td className="p-3">{item.product}</td>
                        <td className="p-3 text-right">{item.qty}</td>
                        <td className="p-3 text-right">{item.amount}</td>
                        <td className="p-3">
                          <span className={`px-2 py-1 rounded text-xs ${item.status === '完成' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                            {item.status}
                          </span>
                        </td>
                        {currentUser.role === 'admin' && (
                          <td className="p-3">
                            <button className="text-red-600 hover:text-red-800" onClick={() => deleteItem('sales', item.id)}>
                              <i className="fa fa-trash"></i> 删除
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 财务收支 */}
          {currentPage === 'finance' && (
            <div>
              <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
                <h2 className="text-xl font-bold">财务收支记录</h2>
                <div className="flex gap-2 flex-wrap">
                  <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700" onClick={addFinance}>
                    <i className="fa fa-plus mr-1"></i> 新增
                  </button>
                  <button className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700" onClick={() => exportCSV(finances, '财务收支台账')}>
                    <i className="fa fa-download mr-1"></i> 导出
                  </button>
                </div>
              </div>
              <div className="bg-white rounded shadow overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="p-3 text-left">日期</th>
                      <th className="p-3 text-left">类型</th>
                      <th className="p-3 text-left">项目</th>
                      <th className="p-3 text-left">关联订单号</th>
                      <th className="p-3 text-right">金额</th>
                      <th className="p-3 text-right">结余</th>
                      <th className="p-3 text-left">备注</th>
                      {currentUser.role === 'admin' && <th className="p-3 text-left">操作</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {finances.map(item => (
                      <tr key={item.id} className="border-b hover:bg-gray-50">
                        <td className="p-3">{item.date}</td>
                        <td className="p-3">
                          <span className={`px-2 py-1 rounded text-xs ${item.ftype === '收入' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                            {item.ftype}
                          </span>
                        </td>
                        <td className="p-3">{item.item}</td>
                        <td className="p-3 font-mono">{item.order_no || ''}</td>
                        <td className={`p-3 text-right font-bold ${item.ftype === '收入' ? 'text-green-600' : 'text-red-600'}`}>
                          {item.money}
                        </td>
                        <td className="p-3 text-right">{item.balance}</td>
                        <td className="p-3">{item.remark || ''}</td>
                        {currentUser.role === 'admin' && (
                          <td className="p-3">
                            <button className="text-red-600 hover:text-red-800" onClick={() => deleteItem('finances', item.id)}>
                              <i className="fa fa-trash"></i> 删除
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 月度报表 */}
          {currentPage === 'report' && (
            <div>
              <h2 className="text-xl font-bold mb-4">月度统计报表</h2>
              <div className="bg-white p-4 rounded shadow mb-6">
                <div className="flex gap-3 items-center flex-wrap">
                  <input type="month" className="border rounded px-3 py-2" value={reportMonth} onChange={e => setReportMonth(e.target.value)} />
                  <button className="bg-blue-600 text-white px-4 py-2 rounded" onClick={calcReport}>生成月度统计</button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded shadow">
                  <h3 className="font-bold mb-2">销售统计</h3>
                  <p className="text-gray-600">选择月份后点击"生成月度统计"查看详细数据</p>
                </div>
                <div className="bg-white p-4 rounded shadow">
                  <h3 className="font-bold mb-2">原料统计</h3>
                  <p className="text-gray-600">选择月份后点击"生成月度统计"查看详细数据</p>
                </div>
                <div className="bg-white p-4 rounded shadow">
                  <h3 className="font-bold mb-2">成品统计</h3>
                  <p className="text-gray-600">选择月份后点击"生成月度统计"查看详细数据</p>
                </div>
                <div className="bg-white p-4 rounded shadow">
                  <h3 className="font-bold mb-2">财务统计</h3>
                  <p className="text-gray-600">选择月份后点击"生成月度统计"查看详细数据</p>
                </div>
              </div>
            </div>
          )}

          {/* 备份与账号（仅管理员） */}
          {currentPage === 'backup' && currentUser.role === 'admin' && (
            <div>
              <h2 className="text-xl font-bold mb-4">数据备份与账号管理</h2>
              <div className="bg-white p-4 rounded shadow mb-4">
                <h3 className="font-bold mb-2">数据备份</h3>
                <button className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 mb-2" onClick={backupData}>
                  <i className="fa fa-save mr-1"></i> 立即备份数据
                </button>
                <p className="text-gray-500 text-sm">备份后可将数据保存到本地硬盘，防止数据丢失。</p>
              </div>
              <div className="bg-white p-4 rounded shadow">
                <h3 className="font-bold mb-2">账号管理</h3>
                <p className="mb-2">当前登录账号：<span className="font-bold">{currentUser.username}</span>（管理员）</p>
                <p className="text-gray-500 text-sm">
                  默认员工账号：user / 123456<br />
                  如需添加更多员工账号，请在Supabase数据库的users表中直接添加。
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
