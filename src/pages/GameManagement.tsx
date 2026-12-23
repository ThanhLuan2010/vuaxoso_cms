import { useEffect, useState, useMemo } from 'react';
import api from '../services/api';
import { Table, Button, Space, Form, Input, Select, Modal, Switch, message, InputNumber, Radio, Checkbox, Card, Tag, Typography, Popover } from 'antd';
import { EditOutlined, MoreOutlined, ReloadOutlined, ArrowLeftOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { isDerived3MienGame } from '../utils/gameUtils';

const DEFAULT_CUTOFF_MAP: Record<string, { cutoff: string; secondCutoff?: string }> = {
  MN: { cutoff: '16:10' },
  MT: { cutoff: '17:10' },
  MB: { cutoff: '18:10' },
  loto_235: { cutoff: '18:10' },
  loto_cap: { cutoff: '18:10' },
  truot_loto: { cutoff: '18:10' },
  bao_loto_2: { cutoff: '18:10' },
  lotto_535: { cutoff: '12:00', secondCutoff: '20:00' },
  lotto_570: { cutoff: '12:30', secondCutoff: '20:30' },
  power_655: { cutoff: '17:20' },
  mega_645: { cutoff: '17:20' },
  max_3d: { cutoff: '17:20' },
  max_3d_pro: { cutoff: '17:20' },
  max_4d: { cutoff: '17:20' },
  dientoan_636: { cutoff: '17:20' },
  than_tai_4: { cutoff: '17:20' },
  dientoan_123: { cutoff: '17:20' },
};

const splitHHMM = (timeStr?: string, fallbackHour = '17', fallbackMinute = '20') => {
  if (timeStr && /^\d{1,2}:\d{1,2}$/.test(timeStr.trim())) {
    const [h, m] = timeStr.trim().split(':');
    return {
      hour: h.padStart(2, '0'),
      minute: m.padStart(2, '0'),
    };
  }
  return { hour: fallbackHour, minute: fallbackMinute };
};

const getDrawTimesDisplay = (cron?: string): string => {
  if (!cron) return '';
  if (cron.startsWith('*/')) return '';
  const parts = cron.trim().split(/\s+/);
  if (parts.length !== 5) return '';
  const minStr = parts[0].padStart(2, '0');
  return parts[1]
    .split(',')
    .map((h) => `${h.padStart(2, '0')}:${minStr}`)
    .join(' & ');
};

export default function GameManagement() {
  const [games, setGames] = useState<any[]>([]);
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingGame, setEditingGame] = useState<any>(null);
  const [returnToGame, setReturnToGame] = useState<any>(null);
  const [scheduleMode, setScheduleMode] = useState('none');
  const [hasSecondSession, setHasSecondSession] = useState(false);

  const [form] = Form.useForm();

  const fetchGames = async (search = '') => {
    try {
      setLoading(true);
      const { data } = await api.get('/games', { params: { search, admin: 'true' } });
      const gamesList = [...data];
      const hasLode = gamesList.some((g: any) => g.code === 'xoso_3mien');
      if (!hasLode && (!search || 'lô đề 3 miền'.includes(search.toLowerCase()) || 'xoso_3mien'.includes(search.toLowerCase()))) {
        gamesList.push({
          _id: 'xoso_3mien_default',
          code: 'xoso_3mien',
          name: 'LÔ ĐỀ 3 MIỀN',
          type: 'lode',
          brandColor: '#E51F27',
          bgColor: '#FCE8EA',
          badge: 'Đủ 3 Miền',
          cronExpression: '',
          drawDurationMinutes: 0,
          isActive: true
        });
      }
      setGames(gamesList);
    } catch (error) {
      message.error('Lỗi lấy danh sách game');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGames();
  }, []);

  const closeModal = () => {
    setIsModalOpen(false);
    form.resetFields();
    setEditingId(null);
    setEditingGame(null);
    setReturnToGame(null);
    setHasSecondSession(false);
  };

  const handleSubmit = async (values: any) => {
    try {
      setSubmitting(true);
      const isLode = isDerived3MienGame(editingGame) || isDerived3MienGame({ code: values.code });
      let finalCron = '';
      if (isLode) {
        finalCron = '';
        values.drawDurationMinutes = 0;
      } else if (values.scheduleMode === 'interval') {
        finalCron = `*/${values.intervalMins || 10} * * * *`;
      } else if (values.scheduleMode === 'daily') {
        const hourExpr = hasSecondSession && values.secondHour !== undefined
          ? `${parseInt(values.hour, 10)},${parseInt(values.secondHour, 10)}`
          : `${parseInt(values.hour, 10)}`;
        finalCron = `${parseInt(values.minute, 10)} ${hourExpr} * * *`;
      } else if (values.scheduleMode === 'weekly') {
        const d = (values.days && values.days.length > 0) ? values.days.join(',') : '*';
        const hourExpr = hasSecondSession && values.secondHour !== undefined
          ? `${parseInt(values.hour, 10)},${parseInt(values.secondHour, 10)}`
          : `${parseInt(values.hour, 10)}`;
        finalCron = `${parseInt(values.minute, 10)} ${hourExpr} * * ${d}`;
      }

      const payload: any = {
        ...values,
        cronExpression: finalCron,
      };

      if (!isLode && values.scheduleMode !== 'interval' && values.cutoffHour && values.cutoffMinute) {
        payload.cutoffTime = `${values.cutoffHour}:${values.cutoffMinute}`;
        if (hasSecondSession && values.secondCutoffHour && values.secondCutoffMinute) {
          payload.secondCutoffTime = `${values.secondCutoffHour}:${values.secondCutoffMinute}`;
        }
      }

      delete payload.scheduleMode;
      delete payload.intervalMins;
      delete payload.hour;
      delete payload.secondHour;
      delete payload.minute;
      delete payload.days;
      delete payload.cutoffHour;
      delete payload.cutoffMinute;
      delete payload.secondCutoffHour;
      delete payload.secondCutoffMinute;

      if (editingId && editingId !== 'xoso_3mien_default') {
        await api.put(`/games/${editingId}`, payload);
        message.success('Cập nhật game thành công');
      } else {
        await api.post('/games', payload);
        message.success('Cập nhật game thành công');
      }
      closeModal();
      fetchGames();
    } catch (error: any) {
      message.error(error?.response?.data?.message || 'Lỗi xử lý');
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (record: any, fromDerivedGame?: any) => {
    setReturnToGame(fromDerivedGame || null);
    setEditingId(record._id);
    setEditingGame(record);

    let mode = 'none';
    let intervalMins = 10;
    let hour = '18';
    let secondHour: string | undefined = undefined;
    let minute = '00';
    let days = ['1', '2', '3', '4', '5', '6', '0'];

    const cron = record.cronExpression;
    if (cron) {
      if (cron.startsWith('*/') && cron.endsWith('* * * *')) {
        mode = 'interval';
        intervalMins = parseInt(cron.split(' ')[0].replace('*/', ''), 10) || 10;
      } else {
        const parts = cron.split(' ');
        if (parts.length === 5) {
          minute = parts[0].padStart(2, '0');
          const hoursList = parts[1].split(',');
          hour = hoursList[0].padStart(2, '0');
          if (hoursList.length > 1) {
            secondHour = hoursList[1].padStart(2, '0');
          }
          if (parts[4] === '*') {
            mode = 'daily';
          } else {
            mode = 'weekly';
            days = parts[4].split(',');
          }
        }
      }
    }

    const defaultCfg = DEFAULT_CUTOFF_MAP[record.code] || { cutoff: '17:20' };
    const effectiveCutoff = record.cutoffTime || defaultCfg.cutoff;
    const effectiveSecondCutoff = record.secondCutoffTime || defaultCfg.secondCutoff;
    const isDualSession = Boolean(secondHour || effectiveSecondCutoff);

    const parsedCutoff = splitHHMM(effectiveCutoff, '17', '20');
    const parsedSecondCutoff = splitHHMM(effectiveSecondCutoff, '20', '00');

    setScheduleMode(mode);
    setHasSecondSession(isDualSession);
    form.setFieldsValue({
      ...record,
      badge: record.badge || '',
      scheduleMode: mode,
      intervalMins,
      hour,
      secondHour,
      minute,
      days,
      cutoffHour: parsedCutoff.hour,
      cutoffMinute: parsedCutoff.minute,
      secondCutoffHour: parsedSecondCutoff.hour,
      secondCutoffMinute: parsedSecondCutoff.minute,
    });
    setIsModalOpen(true);
  };

  const openRegionDetail = async (targetCode: string) => {
    let target = games.find((g) => g.code === targetCode);
    if (!target) {
      try {
        const { data } = await api.get('/games', { params: { admin: 'true' } });
        if (Array.isArray(data)) {
          target = data.find((g: any) => g.code === targetCode);
        }
      } catch {
        // fallback below
      }
    }
    if (!target) {
      message.warning(`Không tìm thấy cấu hình game "${targetCode}".`);
      return;
    }
    openEdit(target, editingGame);
  };

  const columns: any = [
    {
      fixed: 'left',
      title: 'Mã Game',
      dataIndex: 'code',
      key: 'code',
      render: (text: string) => <strong>{text}</strong>
    },
    {
      title: 'Tên Game',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Phân loại',
      dataIndex: 'type',
      key: 'type',
      filters: [
        { text: 'VIETLOTT', value: 'vietlott' },
        { text: 'DIENTOAN', value: 'dientoan' },
        { text: 'KIENTHIET', value: 'kienthiet' },
        { text: 'LÔ ĐỀ', value: 'lode' },
      ],
      onFilter: (value: any, record: any) => record.type === value,
      render: (type: string) => {
        const colors: any = { vietlott: 'red', dientoan: 'blue', kienthiet: 'green', lode: 'purple' };
        const labels: any = { vietlott: 'VIETLOTT', dientoan: 'DIENTOAN', kienthiet: 'KIENTHIET', lode: 'LÔ ĐỀ' };
        return <Tag color={colors[type] || 'default'}>{labels[type] || (type || '').toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Lịch chốt vé',
      key: 'cutoffTime',
      render: (_: any, record: any) => {
        if (isDerived3MienGame(record)) {
          const code = (record.code || '').toLowerCase();
          if (code === 'bao_636') {
            const dt636 = games.find((g) => g.code === 'dientoan_636');
            return <Tag color="geekblue">Theo ĐIỆN TOÁN 6x36 ({dt636?.cutoffTime || '17:20'})</Tag>;
          }
          if (code === 'max_3d_pro' || code === 'max_3d_plus') {
            const max3d = games.find((g) => g.code === 'max_3d');
            return <Tag color="geekblue">Theo MAX 3D ({max3d?.cutoffTime || '17:20'})</Tag>;
          }
          if (['loto_235', 'loto_cap', 'bao_loto_2', 'truot_loto'].includes(code)) {
            const mb = games.find((g) => g.code === 'MB');
            return <Tag color="blue">Theo Miền Bắc ({mb?.cutoffTime || '18:10'})</Tag>;
          }
          return <Tag color="blue">Theo 3 Miền (MN/MT/MB)</Tag>;
        }
        if ((record.cronExpression || '').startsWith('*/') || record.code === 'keno' || record.code === 'bingo18') {
          return <Tag color="cyan">Theo kỳ ({record.drawDurationMinutes || 8}p/kỳ)</Tag>;
        }
        const defaultCfg = DEFAULT_CUTOFF_MAP[record.code];
        const cutoff = record.cutoffTime || defaultCfg?.cutoff;
        const second = record.secondCutoffTime || defaultCfg?.secondCutoff;
        if (!cutoff) return <span style={{ color: '#999' }}>Không có</span>;
        return (
          <Tag icon={<ClockCircleOutlined />} color="volcano">
            {second ? `${cutoff} & ${second}` : cutoff}
          </Tag>
        );
      }
    },
    {
      title: 'Lịch tự động (Cron)',
      dataIndex: 'cronExpression',
      key: 'cronExpression',
      render: (text: string, record: any) => {
          if (isDerived3MienGame(record)) {
            if ((record.code || '').toLowerCase() === 'bao_636') {
              return <Tag color="blue">Theo lịch ĐIỆN TOÁN 6x36</Tag>;
            }
            return <Tag color="blue">Theo lịch Kiến Thiết</Tag>;
          }
          return text ? <code>{text}</code> : <span style={{ color: '#999' }}>Không có</span>;
        }
      },
    {
      title: 'Thời gian 1 kỳ',
      dataIndex: 'drawDurationMinutes',
      key: 'drawDurationMinutes',
      render: (val: number, record: any) => {
          if (isDerived3MienGame(record)) {
            if ((record.code || '').toLowerCase() === 'bao_636') {
              return <Tag color="orange">Theo lịch quay ĐIỆN TOÁN 6x36</Tag>;
            }
            return <Tag color="orange">Theo lịch quay Kiến Thiết</Tag>;
          }
          return (val && val > 0 && (record.code || '').toLowerCase().includes('keno')) ? `${val} phút` : <Tag color="orange">Theo lịch quay</Tag>;
        }
      },
    {
      title: 'Huy hiệu (Nút xanh)',
      dataIndex: 'badge',
      key: 'badge',
      render: (val: string) => val ? (
        <Tag color="#00A859" style={{ borderRadius: 8, fontWeight: 'bold' }}>{val}</Tag>
      ) : <span style={{ color: '#ccc' }}>-</span>
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      filters: [
        { text: 'Đang bật', value: true },
        { text: 'Đã tắt', value: false },
      ],
      onFilter: (value: any, record: any) => !!record.isActive === value,
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'green' : 'default'}>{isActive ? 'Đang bật' : 'Đã tắt'}</Tag>
      )
    },
    {
      title: 'Hành động',
      fixed: 'right',
      key: 'action',
      render: (_: any, record: any) => (
        <Popover
          placement="left"
          trigger="click"
          content={
            <Space direction="vertical" size="small">
              <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(record)} block>Sửa</Button>
            </Space>
          }
        >
          <Button icon={<MoreOutlined />} />
        </Popover>
      )
    }
  ];

  const isLodeEditing = isDerived3MienGame(editingGame);

  const filteredGames = useMemo(() => {
    return games.filter(g => {
      if (typeFilter !== 'all' && g.type !== typeFilter) return false;
      if (statusFilter !== 'all') {
        if (statusFilter === 'active' && !g.isActive) return false;
        if (statusFilter === 'inactive' && g.isActive) return false;
      }
      return true;
    });
  }, [games, typeFilter, statusFilter]);

  return (
    <div className="cms-page-container">
      <div className="cms-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ fontSize: 24, margin: 0 }}>Quản lý Danh sách Game</h2>
      </div>

      <div className="cms-filter-bar" style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', background: '#fff', padding: 12, borderRadius: 8 }}>
        <Input.Search
          placeholder="Tìm theo Tên game, Mã game..."
          allowClear
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onSearch={(value) => fetchGames(value)}
          style={{ width: 260 }}
        />

        <Space size="small">
          <span style={{ fontWeight: 500, fontSize: 13 }}>Phân loại:</span>
          <Select
            value={typeFilter}
            onChange={(val) => setTypeFilter(val)}
            style={{ width: 140 }}
            options={[
              { label: 'Tất cả loại', value: 'all' },
              { label: 'VIETLOTT', value: 'vietlott' },
              { label: 'DIENTOAN', value: 'dientoan' },
              { label: 'KIENTHIET', value: 'kienthiet' },
              { label: 'LÔ ĐỀ', value: 'lode' },
            ]}
          />
        </Space>

        <Space size="small">
          <span style={{ fontWeight: 500, fontSize: 13 }}>Trạng thái:</span>
          <Select
            value={statusFilter}
            onChange={(val) => setStatusFilter(val)}
            style={{ width: 130 }}
            options={[
              { label: 'Tất cả', value: 'all' },
              { label: 'Đang bật', value: 'active' },
              { label: 'Đã tắt', value: 'inactive' },
            ]}
          />
        </Space>

        {(searchText || typeFilter !== 'all' || statusFilter !== 'all') && (
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              setSearchText('');
              setTypeFilter('all');
              setStatusFilter('all');
              fetchGames('');
            }}
            style={{ color: '#ff4d4f', borderColor: '#ff4d4f' }}
          >
            Xoá bộ lọc
          </Button>
        )}
      </div>

      <Table
        className="cms-table-fill"
        scroll={{ y: '100%', x: 'max-content' }}
        columns={columns}
        dataSource={filteredGames}
        rowKey="_id"
        loading={loading}
      />

      <Modal
        title={editingGame?.name ? `Cập nhật Game: ${editingGame.name}` : (editingId ? "Cập nhật Game" : "Thêm Game mới")}
        open={isModalOpen}
        onCancel={closeModal}
        footer={null}
        width={620}
      >
        {returnToGame && (
          <div style={{ marginBottom: 12 }}>
            <Button
              size="small"
              icon={<ArrowLeftOutlined />}
              onClick={() => openEdit(returnToGame)}
            >
              Quay lại {returnToGame.name}
            </Button>
          </div>
        )}
        <Form form={form} layout="vertical" onFinish={handleSubmit}>

          {isLodeEditing ? (() => {
            const code = (editingGame?.code || '').toLowerCase();
            const isMax3dDerived = code === 'max_3d_pro' || code === 'max_3d_plus';
            const isMbOnlyDerived = ['loto_235', 'loto_cap', 'bao_loto_2', 'truot_loto'].includes(code);

            const getRegionInfo = (regionCode: string, label: string, fallbackCutoff: string, fallbackDraw: string) => {
              const g = games.find((item) => item.code === regionCode);
              const cutoff = g?.cutoffTime || DEFAULT_CUTOFF_MAP[regionCode]?.cutoff || fallbackCutoff;
              const draw = getDrawTimesDisplay(g?.cronExpression) || fallbackDraw;
              return { code: regionCode, label, cutoff, draw };
            };

            const regionList = isMax3dDerived
              ? [getRegionInfo('max_3d', 'MAX 3D', '17:20', '18:00')]
              : isMbOnlyDerived
              ? [getRegionInfo('MB', 'Miền Bắc (MB)', '18:10', '18:15')]
              : [
                  getRegionInfo('MN', 'Miền Nam (MN)', '16:10', '16:15'),
                  getRegionInfo('MT', 'Miền Trung (MT)', '17:10', '17:15'),
                  getRegionInfo('MB', 'Miền Bắc (MB)', '18:10', '18:15'),
                ];

            return (
              <Card size="small" style={{ marginBottom: 16, background: '#f6ffed', borderColor: '#b7eb8f' }}>
                <Space direction="vertical" size={8} style={{ width: '100%' }}>
                  <Typography.Text strong style={{ color: '#389e0d', fontSize: 14 }}>
                    ℹ️ {isMax3dDerived
                      ? 'Lịch mở thưởng tự động theo MAX 3D'
                      : isMbOnlyDerived
                      ? 'Lịch mở thưởng tự động theo Xổ Số Miền Bắc (MB)'
                      : 'Lịch mở thưởng tự động theo Xổ Số Kiến Thiết 3 Miền'}
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                    {isMax3dDerived
                      ? 'Trò chơi này dùng chung kỳ quay với MAX 3D. Nhấn nút bên dưới để mở chi tiết và chỉnh sửa lịch chốt của MAX 3D:'
                      : isMbOnlyDerived
                      ? 'Trò chơi này ăn theo kết quả Xổ Số Kiến Thiết Miền Bắc (MB). Nhấn nút bên dưới để mở chi tiết và chỉnh sửa lịch chốt vé của Miền Bắc:'
                      : 'Trò chơi này ăn theo kết quả Xổ Số Kiến Thiết 3 Miền. Nhấn nút ở từng miền để mở chi tiết và chỉnh sửa lịch chốt vé tương ứng:'}
                  </Typography.Text>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                    {regionList.map((r) => (
                      <div
                        key={r.code}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 8,
                          background: '#fff',
                          border: '1px solid #d9f7be',
                          borderRadius: 6,
                          padding: '8px 12px',
                        }}
                      >
                        <div style={{ fontSize: 13, color: '#333' }}>
                          <strong>{r.label}:</strong> Chốt vé <Tag color="volcano" style={{ marginInline: 2 }}>{r.cutoff}</Tag> — Xổ thưởng <Tag color="green" style={{ marginInline: 2 }}>{r.draw}</Tag>
                        </div>
                        <Button
                          size="small"
                          type="primary"
                          ghost
                          icon={<EditOutlined />}
                          onClick={() => openRegionDetail(r.code)}
                        >
                          Mở chi tiết {r.code}
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Typography.Text type="secondary" style={{ fontSize: 12, fontStyle: 'italic', marginTop: 2 }}>
                    * Mọi thay đổi lịch chốt tại miền/game gốc sẽ tự động áp dụng cho trò chơi này.
                  </Typography.Text>
                </Space>
              </Card>
            );
          })() : (
            <>
              <Card size="small" title="Cấu hình lịch chốt vé & mở thưởng" style={{ marginBottom: 16 }}>
                <Form.Item name="scheduleMode" label="Chế độ lịch quay" style={{ marginBottom: 16 }}>
                  <Radio.Group onChange={(e) => setScheduleMode(e.target.value)}>
                    <Space direction="vertical">
                      <Radio value="interval">Chạy liên tục (cách nhau X phút)</Radio>
                      <Radio value="daily">Chạy hàng ngày vào giờ cố định</Radio>
                      <Radio value="weekly">Chạy vào các ngày nhất định trong tuần</Radio>
                      <Radio value="none">Tắt mở thưởng tự động</Radio>
                    </Space>
                  </Radio.Group>
                </Form.Item>

                {scheduleMode === 'interval' && (
                  <Form.Item name="intervalMins" label="Cứ sau bao nhiêu phút thì mở 1 kỳ mới?" style={{ marginBottom: 0 }}>
                    <InputNumber min={1} max={1440} style={{ width: '100%' }} />
                  </Form.Item>
                )}

                {scheduleMode !== 'interval' && (
                  <>
                    <div style={{ background: '#fff7e6', border: '1px solid #ffd591', borderRadius: 6, padding: 12, marginBottom: 16 }}>
                      <Typography.Text strong style={{ display: 'block', marginBottom: 8, color: '#d46b08' }}>
                        <ClockCircleOutlined /> Giờ chốt vé (Ngừng nhận cược - Giờ VN)
                      </Typography.Text>
                      <div style={{ display: 'flex', gap: 16, marginBottom: hasSecondSession ? 12 : 0 }}>
                        <Form.Item name="cutoffHour" label={hasSecondSession ? 'Giờ chốt kỳ 1' : 'Giờ chốt'} style={{ flex: 1, margin: 0 }}>
                          <Select>
                            {Array.from({ length: 24 }, (_, i) => (
                              <Select.Option key={i} value={String(i).padStart(2, '0')}>{String(i).padStart(2, '0')}</Select.Option>
                            ))}
                          </Select>
                        </Form.Item>
                        <Form.Item name="cutoffMinute" label={hasSecondSession ? 'Phút chốt kỳ 1' : 'Phút chốt'} style={{ flex: 1, margin: 0 }}>
                          <Select>
                            {Array.from({ length: 60 }, (_, i) => (
                              <Select.Option key={i} value={String(i).padStart(2, '0')}>{String(i).padStart(2, '0')}</Select.Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </div>
                      {hasSecondSession && (
                        <div style={{ display: 'flex', gap: 16 }}>
                          <Form.Item name="secondCutoffHour" label="Giờ chốt kỳ 2" style={{ flex: 1, margin: 0 }}>
                            <Select>
                              {Array.from({ length: 24 }, (_, i) => (
                                <Select.Option key={i} value={String(i).padStart(2, '0')}>{String(i).padStart(2, '0')}</Select.Option>
                              ))}
                            </Select>
                          </Form.Item>
                          <Form.Item name="secondCutoffMinute" label="Phút chốt kỳ 2" style={{ flex: 1, margin: 0 }}>
                            <Select>
                              {Array.from({ length: 60 }, (_, i) => (
                                <Select.Option key={i} value={String(i).padStart(2, '0')}>{String(i).padStart(2, '0')}</Select.Option>
                              ))}
                            </Select>
                          </Form.Item>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {(scheduleMode === 'daily' || scheduleMode === 'weekly') && (
                  <div style={{ display: 'flex', gap: 16, marginBottom: scheduleMode === 'weekly' ? 16 : 0, flexWrap: 'wrap' }}>
                    <Form.Item name="hour" label={hasSecondSession ? 'Giờ xổ kỳ 1' : 'Giờ xổ'} style={{ flex: 1, minWidth: 100, margin: 0 }}>
                      <Select>
                        {Array.from({ length: 24 }, (_, i) => (
                          <Select.Option key={i} value={String(i).padStart(2, '0')}>{String(i).padStart(2, '0')}</Select.Option>
                        ))}
                      </Select>
                    </Form.Item>
                    {hasSecondSession && (
                      <Form.Item name="secondHour" label="Giờ xổ kỳ 2" style={{ flex: 1, minWidth: 100, margin: 0 }}>
                        <Select>
                          {Array.from({ length: 24 }, (_, i) => (
                            <Select.Option key={i} value={String(i).padStart(2, '0')}>{String(i).padStart(2, '0')}</Select.Option>
                          ))}
                        </Select>
                      </Form.Item>
                    )}
                    <Form.Item name="minute" label="Phút xổ" style={{ flex: 1, minWidth: 100, margin: 0 }}>
                      <Select>
                        {Array.from({ length: 60 }, (_, i) => (
                          <Select.Option key={i} value={String(i).padStart(2, '0')}>{String(i).padStart(2, '0')}</Select.Option>
                        ))}
                      </Select>
                    </Form.Item>
                  </div>
                )}

                {scheduleMode === 'weekly' && (
                  <Form.Item name="days" label="Chọn các ngày trong tuần" style={{ marginBottom: 0 }}>
                    <Checkbox.Group options={[
                      { label: 'T2', value: '1' },
                      { label: 'T3', value: '2' },
                      { label: 'T4', value: '3' },
                      { label: 'T5', value: '4' },
                      { label: 'T6', value: '5' },
                      { label: 'T7', value: '6' },
                      { label: 'CN', value: '0' },
                    ]} />
                  </Form.Item>
                )}
              </Card>

              {scheduleMode === 'interval' && (
                <Form.Item
                  name="drawDurationMinutes"
                  label="Thời lượng 1 kỳ (Phút)"
                  extra="Sau bao lâu kể từ lúc mở thì sẽ đóng kỳ quay?"
                >
                  <InputNumber min={1} style={{ width: '100%' }} />
                </Form.Item>
              )}
            </>
          )}

          <Form.Item
            name="badge"
            label="Huy hiệu nhỏ góc phải (Nút xanh)"
            extra="Hiển thị nút xanh nhỏ góc trên bên phải thẻ Game trên app (VD: Mỗi ngày, Hôm nay xổ, 8p-1 kỳ, T4 & T7, 10p-1 kỳ...)"
          >
            <Input placeholder="Ví dụ: Mỗi ngày, Hôm nay xổ, T2-T7..." allowClear />
          </Form.Item>
          <div style={{ marginBottom: 16, marginTop: -8 }}>
            <span style={{ fontSize: 12, color: '#888', marginRight: 8 }}>Gợi ý nhanh:</span>
            {['Mỗi ngày', 'Hôm nay xổ', '8p-1 kỳ', '10p-1 kỳ', 'T4 & T7', 'T3, T5, T7', 'T2, T4, T6', 'T3 & T6'].map((tag) => (
              <Tag
                key={tag}
                color="green"
                style={{ cursor: 'pointer', marginBottom: 4 }}
                onClick={() => form.setFieldsValue({ badge: tag })}
              >
                + {tag}
              </Tag>
            ))}
          </div>

          <Form.Item
            name="subtext"
            label="Dòng chữ nổi bật (Kéo khách)"
            extra="Hiển thị dưới cùng của thẻ Game (VD: 🏆 2.000.000.000đ hoặc Chọn nhanh - Trúng lớn)"
          >
            <Input placeholder="Ví dụ: 🏆 2.000.000.000đ" />
          </Form.Item>

          {!isLodeEditing && (
            <Form.Item
              name="riggedResult"
              label="Kết quả thao túng cho kỳ tới"
              extra="Nhập các số trúng thưởng cách nhau bởi dấu phẩy (VD: 01, 15, 20). Hệ thống sẽ dùng số này cho kỳ quay ngay tiếp theo rồi tự xóa."
            >
              <Input placeholder="Ví dụ: 01, 15, 20, 25, 30, 45" />
            </Form.Item>
          )}

          <div style={{ display: 'flex', gap: 32 }}>
            <Form.Item name="isActive" label="Cho phép hiển thị/mua" valuePropName="checked">
              <Switch />
            </Form.Item>
            {!isLodeEditing && (
              <Form.Item name="autoRandomResult" label="Tự động sinh kết quả" valuePropName="checked" extra="Áp dụng khi không thao túng">
                <Switch />
              </Form.Item>
            )}
          </div>

          <Form.Item style={{ textAlign: 'right', margin: 0 }}>
            <Space>
              <Button onClick={closeModal} disabled={submitting}>Hủy</Button>
              <Button type="primary" htmlType="submit" loading={submitting} disabled={submitting}>Lưu lại</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
