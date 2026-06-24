/**
 * Tenant Portal Layout
 *
 * Sidebar layout for ChannelVex tenant portal with tenant-scoped navigation.
 * Matches the InsightVex dashboard layout patterns (dark theme, header, breadcrumb).
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import {
  Layout,
  Menu,
  Typography,
  Button,
  Spin,
  Avatar,
  Dropdown,
  Breadcrumb,
  Tooltip,
  App,
} from 'antd';
import type { MenuProps } from 'antd';
import {
  DashboardOutlined,
  MessageOutlined,
  TeamOutlined,
  FileTextOutlined,
  CloudOutlined,
  FormOutlined,
  SettingOutlined,
  SwapOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  UserOutlined,
  LogoutOutlined,
  BulbOutlined,
  HomeOutlined,
  CustomerServiceOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { LanguageSelector } from '@/components/LanguageSelector';
import { tenantPortalApi } from '@/lib/api';
import { clearAuthSession } from '@/lib/auth/token-store';

const { Sider, Header, Content } = Layout;
const { Text } = Typography;

type MenuItem = Required<MenuProps>['items'][number];

export default function TenantPortalLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, isDark, theme, setTheme, isApexHost, activeTenantId, tenantMemberships } = useApp();
  const { message } = App.useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [storageEnabled, setStorageEnabled] = useState(false);

  // The tenant portal lives on tenant subdomains. On the apex host (platform
  // admin surface) there is no tenant scope, so bounce the user back to the
  // workspace selector so they can pick a tenant and land on its subdomain.
  useEffect(() => {
    if (isApexHost) {
      navigate('/workspace', { replace: true });
    }
  }, [isApexHost, navigate]);

  // Fetch config to determine if storage sources are available
  useEffect(() => {
    if (isApexHost) return;
    tenantPortalApi.getConfig().then(res => {
      const data = res.data?.data || res.data || {};
      const providers = data.storageProviders || data.availableStorageProviders || [];
      setStorageEnabled(providers.length > 0);
    }).catch(() => {});
  }, [isApexHost]);

  const tenantName =
    tenantMemberships.find((m) => m.id === activeTenantId)?.name || 'Tenant Portal';

  if (isApexHost) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <Spin size="large" />
      </div>
    );
  }

  // Get current user from localStorage
  const getCurrentUser = () => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        return JSON.parse(userStr);
      }
    } catch (e) {
      console.error('Failed to parse user data:', e);
    }
    return null;
  };

  const currentUser = getCurrentUser();
  const displayName = currentUser?.name || currentUser?.email?.split('@')[0] || t.common.user;

  // Determine selected key from path
  const pathname = location.pathname;
  const pathSegments = pathname.replace('/tenant-portal', '').split('/').filter(Boolean);
  const selectedKey = pathSegments[0] || 'dashboard';

  const menuItems: MenuItem[] = [
    {
      key: 'dashboard',
      icon: <DashboardOutlined />,
      label: t.tenantPortal?.dashboard || 'Dashboard',
    },
    {
      key: 'conversations',
      icon: <MessageOutlined />,
      label: t.tenantPortal?.conversations || 'Conversations',
    },
    {
      key: 'end-users',
      icon: <TeamOutlined />,
      label: t.tenantPortal?.endUsers || 'End Users',
    },
    {
      key: 'members',
      icon: <TeamOutlined />,
      label: t.tenantPortal?.members || 'Members',
    },
    {
      key: 'knowledge-base',
      icon: <FileTextOutlined />,
      label: t.tenantPortal?.knowledgeBase || 'Knowledge Base',
    },
    {
      key: 'storage-sources',
      icon: <CloudOutlined />,
      label: t.tenantPortal?.storageSources || 'Storage Sources',
    },
    {
      key: 'templates',
      icon: <FormOutlined />,
      label: t.tenantPortal?.templates || 'Templates',
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: t.tenantPortal?.settings || 'Settings',
    },
  ];

  const handleMenuClick: MenuProps['onClick'] = (info) => {
    if (info.key === 'dashboard') {
      navigate('/tenant-portal');
    } else {
      navigate(`/tenant-portal/${info.key}`);
    }
  };

  // User dropdown menu
  const userMenuItems: MenuProps['items'] = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: t.common.profile,
      onClick: () => navigate('/dashboard/profile'),
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: t.common.logout,
      danger: true,
      onClick: () => {
        clearAuthSession();
        message.success(t.messages.logoutSuccess);
        navigate('/login');
      },
    },
  ];

  // Generate breadcrumb items based on current path
  const getBreadcrumbItems = () => {
    const segments = pathname.split('/').filter(Boolean);
    const breadcrumbNameMap: Record<string, string> = {
      'tenant-portal': t.tenantPortal?.title || 'ChannelVex',
      dashboard: t.tenantPortal?.dashboard || 'Dashboard',
      conversations: t.tenantPortal?.conversations || 'Conversations',
      'end-users': t.tenantPortal?.endUsers || 'End Users',
      members: t.tenantPortal?.members || 'Members',
      'knowledge-base': t.tenantPortal?.knowledgeBase || 'Knowledge Base',
      'storage-sources': t.tenantPortal?.storageSources || 'Storage Sources',
      templates: t.tenantPortal?.templates || 'Templates',
      settings: t.tenantPortal?.settings || 'Settings',
    };

    const items = [
      {
        title: (
          <a onClick={() => navigate('/tenant-portal')}>
            <HomeOutlined /> {t.common.home}
          </a>
        ),
      },
    ];

    segments.forEach((segment, index) => {
      const path = `/${segments.slice(0, index + 1).join('/')}`;
      const isLast = index === segments.length - 1;
      const title = breadcrumbNameMap[segment] || segment;

      if (isLast) {
        items.push({ title: <span>{title}</span> });
      } else {
        items.push({
          title: <a onClick={() => navigate(path)}>{title}</a>,
        });
      }
    });

    return items;
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* Sidebar */}
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={200}
        theme={isDark ? 'dark' : 'light'}
        style={{
          overflow: 'auto',
          height: '100vh',
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 100,
          boxShadow: '2px 0 8px rgba(0,0,0,0.06)',
        }}
      >
        {/* Logo / Tenant Name */}
        <div
          style={{
            height: 64,
            margin: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isDark ? '#fff' : '#000',
            fontSize: collapsed ? 16 : 18,
            fontWeight: 'bold',
            transition: 'all 0.2s',
            gap: collapsed ? 0 : 10,
            cursor: 'pointer',
          }}
          onClick={() => navigate('/tenant-portal')}
        >
          <CustomerServiceOutlined style={{ fontSize: collapsed ? 24 : 28, color: '#52c41a' }} />
          {!collapsed && (
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {tenantName}
            </span>
          )}
        </div>

        {/* Navigation Menu */}
        <Menu
          theme={isDark ? 'dark' : 'light'}
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          onClick={handleMenuClick}
          style={{ border: 'none' }}
        />

        {/* Change workspace link at bottom */}
        <div style={{
          position: 'absolute',
          bottom: 16,
          width: '100%',
          padding: collapsed ? '8px' : '8px 16px',
          textAlign: 'center',
        }}>
          <Button
            type="text"
            icon={<SwapOutlined />}
            onClick={() => navigate('/workspace')}
            size="small"
            block={!collapsed}
          >
            {!collapsed && (t.tenantPortal?.changeWorkspace || 'Change Workspace')}
          </Button>
        </div>
      </Sider>

      {/* Main Layout */}
      <Layout style={{ marginLeft: collapsed ? 80 : 200, transition: 'all 0.2s' }}>
        {/* Header */}
        <Header
          style={{
            padding: '0 24px',
            background: isDark ? '#141414' : '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 1,
            boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
            borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
          }}
        >
          {/* Left side - Collapse trigger */}
          <div className="pro-header-left" style={{ flex: 1 }}>
            <div
              className="pro-header-item"
              onClick={() => setCollapsed(!collapsed)}
              style={{ background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)' }}
            >
              {React.createElement(collapsed ? MenuUnfoldOutlined : MenuFoldOutlined, {
                style: { fontSize: 18 },
              })}
            </div>
          </div>

          {/* Right side - Theme, Language, User menu */}
          <div className="pro-header-right">
            {/* Theme Toggle */}
            <Dropdown
              menu={{
                items: [
                  {
                    key: 'light',
                    label: t.theme.light,
                    icon: <BulbOutlined />,
                  },
                  {
                    key: 'dark',
                    label: t.theme.dark,
                    icon: <BulbOutlined />,
                  },
                  {
                    key: 'auto',
                    label: t.theme.auto,
                    icon: <SettingOutlined />,
                  },
                ],
                selectedKeys: [theme],
                onClick: ({ key }) => {
                  setTheme(key as 'light' | 'dark' | 'auto');
                  const themeMessages = {
                    light: t.messages.switchedToLight,
                    dark: t.messages.switchedToDark,
                    auto: t.messages.switchedToAuto,
                  };
                  message.success(themeMessages[key as keyof typeof themeMessages]);
                },
              }}
              placement="bottomRight"
              trigger={['click']}
            >
              <Tooltip title={t.theme[theme as 'light' | 'dark' | 'auto']}>
                <div className="pro-header-item">
                  <BulbOutlined style={{ fontSize: 18 }} />
                </div>
              </Tooltip>
            </Dropdown>

            {/* Language Selector */}
            <LanguageSelector
              showAllLocales={true}
              size="small"
              width={130}
              variant="borderless"
            />

            {/* Divider */}
            <div className="pro-header-divider" style={{ background: isDark ? '#303030' : '#f0f0f0' }} />

            {/* User Menu */}
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <div className="pro-header-user">
                <Avatar icon={<UserOutlined />} size={32} style={{ backgroundColor: '#1890ff' }} />
                <span className="pro-header-user-name" style={{ color: isDark ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.85)' }}>
                  {displayName}
                </span>
              </div>
            </Dropdown>
          </div>
        </Header>

        {/* Breadcrumb */}
        <div
          style={{
            padding: '16px 24px',
            background: isDark ? '#141414' : '#fff',
            borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
          }}
        >
          <Breadcrumb items={getBreadcrumbItems()} />
        </div>

        {/* Content */}
        <Content
          style={{
            margin: 24,
            padding: 24,
            background: isDark ? '#141414' : '#fff',
            borderRadius: 8,
            minHeight: 280,
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
