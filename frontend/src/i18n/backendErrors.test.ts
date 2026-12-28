import { afterEach, describe, expect, it } from 'vitest'
import { currentLocale, setLocale } from './index'
import { localizeErrorMessage, stripAppErrorPrefix } from './backendErrors'

describe('backendErrors localization', () => {
  const originalLocale = currentLocale.value

  afterEach(() => {
    setLocale(originalLocale)
  })

  it('strips AppError prefixes while keeping non-empty details and preserving bare prefixes', () => {
    expect(stripAppErrorPrefix('bad request: 语音请求失败 (429 Too Many Requests): server busy: queue full'))
      .toBe('语音请求失败 (429 Too Many Requests): server busy: queue full')
    expect(stripAppErrorPrefix('not found: 未找到朗读引擎')).toBe('未找到朗读引擎')
    expect(stripAppErrorPrefix('bad request: ')).toBe('bad request:')
  })

  it('localizes speech error toasts in English and Vietnamese', () => {
    const raw = 'bad request: 语音请求失败 (429 Too Many Requests): server busy: queue full'
    const skipped = `已跳过朗读失败的片段：${raw}`

    setLocale('zh-CN')
    expect(localizeErrorMessage(raw)).toBe('语音请求失败 (429 Too Many Requests): server busy: queue full')

    setLocale('en-US')
    expect(localizeErrorMessage(raw)).toBe('Speech request failed (429 Too Many Requests): server busy: queue full')
    expect(localizeErrorMessage(skipped)).toBe(
      'Skipped failed TTS segment: Speech request failed (429 Too Many Requests): server busy: queue full',
    )

    setLocale('vi-VN')
    expect(localizeErrorMessage(raw)).toBe('Yêu cầu giọng nói thất bại (429 Too Many Requests): server busy: queue full')
    expect(localizeErrorMessage(skipped)).toBe(
      'Đã bỏ qua đoạn đọc bị lỗi: Yêu cầu giọng nói thất bại (429 Too Many Requests): server busy: queue full',
    )
  })

  it('translates desktop update progress messages', () => {
    setLocale('en-US')
    expect(localizeErrorMessage('正在确认最新版本')).toBe('Checking latest version')
    expect(localizeErrorMessage('正在下载更新文件')).toBe('Downloading update package')

    setLocale('vi-VN')
    expect(localizeErrorMessage('正在确认最新版本')).toBe('Đang xác nhận phiên bản mới nhất')
    expect(localizeErrorMessage('正在下载更新文件')).toBe('Đang tải tệp cập nhật')
  })

  it('translates window shadow error messages', () => {
    setLocale('en-US')
    expect(localizeErrorMessage('设置窗口阴影失败：系统不支持')).toBe('Failed to set window shadow: 系统不支持')

    setLocale('vi-VN')
    expect(localizeErrorMessage('设置窗口阴影失败：系统不支持')).toBe('Đặt bóng đổ cửa sổ thất bại: 系统不支持')
  })

  it('translates update size mismatch and XMNote receiver errors', () => {
    setLocale('en-US')
    expect(localizeErrorMessage('更新文件大小与发行版记录不一致（应为 1024 字节，实际为 512 字节）')).toBe(
      'Update file size does not match release record (expected 1024 bytes, got 512 bytes)',
    )
    expect(localizeErrorMessage('纸间书摘拒绝接收')).toBe('XMNote rejected the request')

    setLocale('vi-VN')
    expect(localizeErrorMessage('更新文件下载不完整（应为 2048 字节，实际为 1000 字节）')).toBe(
      'Tải tệp cập nhật chưa hoàn tất (dự kiến 2048 byte, thực tế 1000 byte)',
    )
    expect(localizeErrorMessage('下载更新失败: 服务器返回 404')).toBe(
      'Tải bản cập nhật thất bại: máy chủ trả về 404',
    )
  })

  it('translates chapter cache selection and empty parsed content errors', () => {
    setLocale('en-US')
    expect(localizeErrorMessage('请选择章节')).toBe('Please select chapters')
    expect(localizeErrorMessage('正文解析为空, 未写入缓存')).toBe('Parsed chapter content is empty, not cached')

    setLocale('vi-VN')
    expect(localizeErrorMessage('请选择章节')).toBe('Vui lòng chọn chương')
    expect(localizeErrorMessage('正文解析为空, 未写入缓存')).toBe('Nội dung phân tích trống, chưa lưu vào bộ nhớ đệm')
    expect(localizeErrorMessage('书源搜索超时')).toBe('Tìm kiếm nguồn sách quá thời gian')
    expect(localizeErrorMessage('规则名称不能为空')).toBe('Tên quy tắc không được để trống')
    expect(localizeErrorMessage('本地书籍没有可刷新的书源详情')).toBe('Sách cục bộ không có chi tiết nguồn để làm mới')
    expect(localizeErrorMessage('远端备份压缩包超过 128 MB')).toBe('Gói sao lưu từ xa vượt quá 128 MB')
    expect(localizeErrorMessage('端口不能为 0')).toBe('Cổng không thể là 0')
    expect(localizeErrorMessage('保存配置失败: permission denied')).toBe('Lưu cấu hình thất bại: permission denied')
  })

  it('translates MCP configuration and port errors', () => {
    setLocale('en-US')
    expect(localizeErrorMessage('端口不能为 0')).toBe('Port cannot be 0')
    expect(localizeErrorMessage('保存配置失败: disk full')).toBe('Failed to save configuration: disk full')
    expect(localizeErrorMessage('bind failed；恢复原设置也失败: io error')).toBe(
      'bind failed; restoring previous settings also failed: io error',
    )
  })

  it('translates local book and cookie errors', () => {
    setLocale('en-US')
    expect(localizeErrorMessage('Cookie 格式无效')).toBe('Invalid cookie format')
    expect(localizeErrorMessage('EPUB 文件损坏')).toBe('Corrupted EPUB file')
    expect(localizeErrorMessage('EPUB 资源不存在')).toBe('EPUB resource not found')
    expect(localizeErrorMessage('PDF 文件没有可读页面')).toBe('PDF file has no readable pages')
    expect(localizeErrorMessage('TXT 文件内容不能为空')).toBe('TXT file content cannot be empty')
    expect(localizeErrorMessage('PDF 解析任务失败: panic')).toBe('PDF parsing task failed: panic')
    expect(localizeErrorMessage('页面地址无效: bad url')).toBe('Invalid page URL: bad url')
    expect(localizeErrorMessage('读取 Cookie 失败: timeout')).toBe('Failed to read cookies: timeout')

    setLocale('vi-VN')
    expect(localizeErrorMessage('EPUB 文件损坏')).toBe('Tệp EPUB bị hỏng')
    expect(localizeErrorMessage('TXT 文件内容不能为空')).toBe('Nội dung tệp TXT không được để trống')
    expect(localizeErrorMessage('读取 Cookie 失败: timeout')).toBe('Đọc Cookie thất bại: timeout')
  })

  it('translates source browser and response limit errors', () => {
    setLocale('en-US')
    expect(localizeErrorMessage('站点验证已完成，已自动重试')).toBe('Site verification completed; automatically retried')
    expect(localizeErrorMessage('后台网页加载超时（60 秒），请检查代理或稍后重试')).toBe(
      'Background webpage load timed out (60s); check proxy or try again later',
    )
    expect(localizeErrorMessage('响应体超过 1024 字节上限，已中止读取')).toBe(
      'Response body exceeded 1024-byte limit; reading aborted',
    )
    expect(localizeErrorMessage('打开书源验证窗口失败: denied')).toBe('Failed to open source verification window: denied')

    setLocale('vi-VN')
    expect(localizeErrorMessage('验证窗口已关闭，页面结果未保存')).toBe(
      'Cửa sổ xác thực đã đóng, kết quả trang chưa được lưu',
    )
    expect(localizeErrorMessage('响应体过大（2048 字节），已中止读取')).toBe(
      'Phản hồi quá lớn (2048 byte), đã dừng đọc',
    )
    expect(localizeErrorMessage('读取页面状态失败: closed')).toBe('Đọc trạng thái trang thất bại: closed')
    expect(localizeErrorMessage('无法访问导出路径：/tmp/bad')).toBe('Không thể truy cập đường dẫn xuất: /tmp/bad')
  })
})
