/**
 * AuditLogFilters Component
 * Filter controls for audit log table
 */

import { useState, useEffect } from 'react';
import { Card, Form, Select, DatePicker, Button, Space, Row, Col } from 'antd';
import { FilterOutlined, ClearOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type { PrivacyMode } from '@/lib/api';
import dayjs, { Dayjs } from 'dayjs';

const { RangePicker } = DatePicker;

export interface AuditFilters {
  userId?: string;
  workflowId?: string;
  privacyMode?: PrivacyMode;
  actionType?: string;
  success?: boolean;
  dateFrom?: Date;
  dateTo?: Date;
}

interface AuditLogFiltersProps {
  onFilterChange: (filters: AuditFilters) => void;
  users?: Array<{ id: string; name: string }>;
  workflows?: Array<{ id: string; name: string }>;
}

export function AuditLogFilters({ onFilterChange, users = [], workflows = [] }: AuditLogFiltersProps) {
  const { t } = useApp();
  const [form] = Form.useForm();

  const handleSubmit = (values: any) => {
    const filters: AuditFilters = {};

    if (values.userId) filters.userId = values.userId;
    if (values.workflowId) filters.workflowId = values.workflowId;
    if (values.privacyMode) filters.privacyMode = values.privacyMode;
    if (values.actionType) filters.actionType = values.actionType;
    if (values.success !== undefined && values.success !== 'all') {
      filters.success = values.success === 'true';
    }
    if (values.dateRange && values.dateRange[0] && values.dateRange[1]) {
      filters.dateFrom = values.dateRange[0].toDate();
      filters.dateTo = values.dateRange[1].toDate();
    }

    onFilterChange(filters);
  };

  const handleReset = () => {
    form.resetFields();
    onFilterChange({});
  };

  const privacyModeOptions = [
    { value: 'zero_data', label: t.privacy?.zeroData || 'Zero Data' },
    { value: 'summary_only', label: t.privacy?.summaryOnly || 'Summary Only' },
    { value: 'full_ai', label: t.privacy?.fullAi || 'Full AI' },
  ];

  const actionTypeOptions = [
    { value: 'sql_generation', label: 'SQL Generation' },
    { value: 'data_analysis', label: 'Data Analysis' },
    { value: 'aggregation', label: 'Aggregation' },
    { value: 'natural_language', label: 'Natural Language' },
  ];

  const successOptions = [
    { value: 'all', label: t.privacy?.all || 'All' },
    { value: 'true', label: t.privacy?.allowed || 'Allowed' },
    { value: 'false', label: t.privacy?.denied || 'Denied' },
  ];

  return (
    <Card size="small" style={{ marginBottom: 16 }}>
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{ success: 'all' }}
      >
        <Row gutter={16}>
          <Col xs={24} sm={12} md={6}>
            <Form.Item
              label={t.privacy?.user || 'User'}
              name="userId"
            >
              <Select
                placeholder={t.privacy?.selectUser || 'Select user'}
                allowClear
                showSearch
                optionFilterProp="label"
                options={users.map((u) => ({ value: u.id, label: u.name || u.id }))}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item
              label={t.privacy?.workflow || 'Workflow'}
              name="workflowId"
            >
              <Select
                placeholder={t.privacy?.selectWorkflow || 'Select workflow'}
                allowClear
                showSearch
                optionFilterProp="label"
                options={workflows.map((w) => ({ value: w.id, label: w.name || w.id }))}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item
              label={t.privacy?.privacyMode || 'Privacy Mode'}
              name="privacyMode"
            >
              <Select
                placeholder={t.privacy?.selectMode || 'Select mode'}
                allowClear
                options={privacyModeOptions}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item
              label={t.privacy?.actionType || 'Action Type'}
              name="actionType"
            >
              <Select
                placeholder={t.privacy?.selectType || 'Select type'}
                allowClear
                options={actionTypeOptions}
              />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col xs={24} sm={12} md={6}>
            <Form.Item
              label={t.privacy?.result || 'Result'}
              name="success"
            >
              <Select options={successOptions} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={12}>
            <Form.Item
              label={t.privacy?.dateRange || 'Date Range'}
              name="dateRange"
            >
              <RangePicker style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={24} md={6}>
            <Form.Item label=" ">
              <Space>
                <Button type="primary" htmlType="submit" icon={<FilterOutlined />}>
                  {t.privacy?.filter || 'Filter'}
                </Button>
                <Button onClick={handleReset} icon={<ClearOutlined />}>
                  {t.privacy?.reset || 'Reset'}
                </Button>
              </Space>
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Card>
  );
}

export default AuditLogFilters;
