/**
 * DynamicChart Component
 * Renders ECharts based on dynamic data from chat responses
 */

import { useEffect, useRef, useMemo } from 'react';
import * as echarts from 'echarts';
import { useApp } from '@/contexts/AppContext';

export type ChartType = 'bar' | 'line' | 'pie' | 'area' | 'scatter' | 'table';

export interface ChartData {
  type: ChartType;
  xAxis?: string;
  yAxis?: string;
  columns?: string[];
  data?: Array<Record<string, any>>;
  title?: string;
}

interface DynamicChartProps {
  chartData: ChartData;
  height?: number;
  preferredType?: ChartType;
  showDataLabels?: boolean;
  showLegend?: boolean;
  colorTheme?: string;
}

// Color palettes
const colorPalettes = {
  default: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272', '#fc8452', '#9a60b4', '#ea7ccc'],
  colorblind: ['#0077BB', '#33BBEE', '#009988', '#EE7733', '#CC3311', '#EE3377', '#BBBBBB'],
  dark: ['#6366f1', '#22c55e', '#eab308', '#ef4444', '#06b6d4', '#8b5cf6', '#f97316', '#ec4899'],
  light: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#8b5cf6', '#f97316', '#ec4899'],
};

export function DynamicChart({
  chartData,
  height = 320,
  preferredType,
  showDataLabels = false,
  showLegend = true,
  colorTheme = 'default',
}: DynamicChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  const { isDark } = useApp();

  // Determine actual chart type (prefer user setting, fall back to data type)
  const chartType = useMemo(() => {
    if (preferredType && preferredType !== 'table') return preferredType;
    return chartData.type || 'bar';
  }, [preferredType, chartData.type]);

  // Format value for display
  const formatValue = (value: any): string => {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'number') {
      // Format with 2 decimal places for floats, no decimals for integers
      return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(2);
    }
    if (value instanceof Date) {
      return value.toLocaleDateString();
    }
    // Format date strings
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      try {
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
          return date.toLocaleDateString();
        }
      } catch {
        // Fall through to return original string
      }
    }
    return String(value);
  };

  // Prepare chart data
  const { xAxisData, seriesData, seriesName } = useMemo(() => {
    if (!chartData.data || chartData.data.length === 0) {
      return { xAxisData: [], seriesData: [], seriesName: '' };
    }

    const xKey = chartData.xAxis || chartData.columns?.[0] || Object.keys(chartData.data[0])[0];
    const yKey = chartData.yAxis || chartData.columns?.[1] || Object.keys(chartData.data[0])[1];

    return {
      xAxisData: chartData.data.map(row => formatValue(row[xKey])),
      seriesData: chartData.data.map(row => {
        const val = row[yKey];
        return typeof val === 'number' ? val : parseFloat(val) || 0;
      }),
      seriesName: yKey,
    };
  }, [chartData]);

  // Build chart options based on type
  const chartOptions = useMemo((): echarts.EChartsOption => {
    const colors = colorPalettes[colorTheme as keyof typeof colorPalettes] || colorPalettes.default;
    const textColor = isDark ? '#e5e7eb' : '#374151';
    const gridLineColor = isDark ? '#374151' : '#e5e7eb';

    const baseOptions: echarts.EChartsOption = {
      color: colors,
      backgroundColor: 'transparent',
      textStyle: { color: textColor },
      tooltip: {
        trigger: chartType === 'pie' ? 'item' : 'axis',
        backgroundColor: isDark ? '#1f2937' : '#ffffff',
        borderColor: isDark ? '#374151' : '#e5e7eb',
        textStyle: { color: textColor },
        formatter: chartType === 'pie'
          ? '{b}: {c} ({d}%)'
          : (params: any) => {
              if (Array.isArray(params)) {
                const p = params[0];
                return `${p.name}<br/>${p.seriesName}: ${typeof p.value === 'number' ? p.value.toFixed(2) : p.value}`;
              }
              return '';
            },
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: showLegend ? '15%' : '10%',
        top: chartData.title ? '15%' : '10%',
        containLabel: true,
      },
    };

    if (chartData.title) {
      baseOptions.title = {
        text: chartData.title,
        left: 'center',
        textStyle: { color: textColor, fontSize: 14 },
      };
    }

    if (showLegend && chartType !== 'pie') {
      baseOptions.legend = {
        bottom: 0,
        textStyle: { color: textColor },
      };
    }

    switch (chartType) {
      case 'bar':
        return {
          ...baseOptions,
          xAxis: {
            type: 'category',
            data: xAxisData,
            axisLabel: {
              color: textColor,
              rotate: xAxisData.length > 31 ? 45 : xAxisData.length > 10 ? 30 : 0,
              interval: xAxisData.length > 60 ? 'auto' : xAxisData.length > 31 ? 1 : 0,
              fontSize: xAxisData.length > 20 ? 11 : 12,
              formatter: (value: string) => {
                // Format date strings more compactly: "2026-02-01" → "02/01"
                if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.slice(5);
                return value.length > 15 ? value.slice(0, 15) + '...' : value;
              },
            },
            axisLine: { lineStyle: { color: gridLineColor } },
          },
          yAxis: {
            type: 'value',
            axisLabel: { color: textColor },
            axisLine: { lineStyle: { color: gridLineColor } },
            splitLine: { lineStyle: { color: gridLineColor, type: 'dashed' } },
          },
          series: [{
            name: seriesName,
            type: 'bar',
            data: seriesData,
            itemStyle: {
              borderRadius: [4, 4, 0, 0],
            },
            label: showDataLabels ? {
              show: true,
              position: 'top',
              color: textColor,
              formatter: (p: any) => p.value?.toFixed(2),
            } : undefined,
          }],
        };

      case 'line':
      case 'area':
        return {
          ...baseOptions,
          xAxis: {
            type: 'category',
            data: xAxisData,
            boundaryGap: false,
            axisLabel: {
              color: textColor,
              rotate: xAxisData.length > 8 ? 30 : 0,
            },
            axisLine: { lineStyle: { color: gridLineColor } },
          },
          yAxis: {
            type: 'value',
            axisLabel: { color: textColor },
            axisLine: { lineStyle: { color: gridLineColor } },
            splitLine: { lineStyle: { color: gridLineColor, type: 'dashed' } },
          },
          series: [{
            name: seriesName,
            type: 'line',
            smooth: true,
            data: seriesData,
            areaStyle: chartType === 'area' ? { opacity: 0.3 } : undefined,
            label: showDataLabels ? {
              show: true,
              position: 'top',
              color: textColor,
            } : undefined,
          }],
        };

      case 'pie':
        return {
          ...baseOptions,
          legend: showLegend ? {
            orient: 'horizontal',
            bottom: 0,
            textStyle: { color: textColor },
          } : undefined,
          series: [{
            type: 'pie',
            radius: ['40%', '70%'],
            center: ['50%', '50%'],
            data: xAxisData.map((name, i) => ({
              name,
              value: seriesData[i],
            })),
            label: {
              show: showDataLabels,
              color: textColor,
              formatter: '{b}: {d}%',
            },
            emphasis: {
              itemStyle: {
                shadowBlur: 10,
                shadowOffsetX: 0,
                shadowColor: 'rgba(0, 0, 0, 0.5)',
              },
            },
          }],
        };

      case 'scatter':
        return {
          ...baseOptions,
          xAxis: {
            type: 'category',
            data: xAxisData,
            axisLabel: { color: textColor },
            axisLine: { lineStyle: { color: gridLineColor } },
          },
          yAxis: {
            type: 'value',
            axisLabel: { color: textColor },
            axisLine: { lineStyle: { color: gridLineColor } },
            splitLine: { lineStyle: { color: gridLineColor, type: 'dashed' } },
          },
          series: [{
            name: seriesName,
            type: 'scatter',
            data: seriesData,
            symbolSize: 12,
          }],
        };

      default:
        return baseOptions;
    }
  }, [chartType, xAxisData, seriesData, seriesName, isDark, showDataLabels, showLegend, colorTheme, chartData.title]);

  // Initialize and update chart
  useEffect(() => {
    if (!chartRef.current || chartType === 'table') return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current, isDark ? 'dark' : undefined);
    }

    chartInstance.current.setOption(chartOptions, true);

    const handleResize = () => chartInstance.current?.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [chartOptions, chartType, isDark]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      chartInstance.current?.dispose();
      chartInstance.current = null;
    };
  }, []);

  // Don't render chart if no data or it's table type (handled by markdown)
  if (!chartData.data || chartData.data.length === 0 || chartType === 'table') {
    return null;
  }

  return (
    <div
      ref={chartRef}
      style={{
        width: '100%',
        height: `${height}px`,
        marginTop: 12,
        marginBottom: 8,
        borderRadius: 8,
        backgroundColor: isDark ? '#1f2937' : '#f9fafb',
      }}
    />
  );
}

export default DynamicChart;
