'use client';

import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';

interface PieChartProps {
  data: {
    completed: number;
    failed: number;
    running?: number;
    pending?: number;
  };
  height?: number;
}

export default function PieChart({ data, height = 300 }: PieChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    // 初始化圖表
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    // 準備數據
    const chartData = [
      { value: data.completed, name: '成功', itemStyle: { color: '#10b981' } },
      { value: data.failed, name: '失敗', itemStyle: { color: '#ef4444' } },
    ];

    if (data.running && data.running > 0) {
      chartData.push({
        value: data.running,
        name: '執行中',
        itemStyle: { color: '#3b82f6' },
      });
    }

    if (data.pending && data.pending > 0) {
      chartData.push({
        value: data.pending,
        name: '待執行',
        itemStyle: { color: '#f59e0b' },
      });
    }

    // 配置圖表
    const option: echarts.EChartsOption = {
      title: {
        text: '執行狀態分布',
        left: 'center',
      },
      tooltip: {
        trigger: 'item',
        formatter: '{a} <br/>{b}: {c} ({d}%)',
      },
      legend: {
        orient: 'vertical',
        left: 'left',
        top: 'middle',
      },
      series: [
        {
          name: '執行狀態',
          type: 'pie',
          radius: ['40%', '70%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 10,
            borderColor: '#fff',
            borderWidth: 2,
          },
          label: {
            show: false,
            position: 'center',
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 20,
              fontWeight: 'bold',
            },
          },
          labelLine: {
            show: false,
          },
          data: chartData,
        },
      ],
    };

    chartInstance.current.setOption(option);

    // 處理窗口大小變化
    const handleResize = () => {
      chartInstance.current?.resize();
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [data]);

  // 清理
  useEffect(() => {
    return () => {
      chartInstance.current?.dispose();
    };
  }, []);

  return <div ref={chartRef} style={{ width: '100%', height: `${height}px` }} />;
}
