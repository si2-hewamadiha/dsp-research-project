import os
import joblib
import pandas as pd
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

FORECAST_MODEL_PATH = os.path.join(os.path.dirname(__file__), 'category_forecast_model.pkl')
FORECAST_FEATURES = ['category', 'month', 'day', 'dayofweek', 'weekofyear', 'is_weekend']

forecast_bundle = None


def load_forecast_bundle():
    global forecast_bundle
    if forecast_bundle is None:
        if not os.path.exists(FORECAST_MODEL_PATH):
            raise FileNotFoundError(
                f'Forecast model file not found at {FORECAST_MODEL_PATH}. Run train_model_for_categroy.py first.'
            )
        forecast_bundle = joblib.load(FORECAST_MODEL_PATH)
    return forecast_bundle


def get_week_of_year(date_value):
    return int(date_value.isocalendar().week)


def build_forecast_rows(categories, start_date, days):
    dates = pd.date_range(start=start_date, periods=days, freq='D')
    rows = []
    for date_value in dates:
        for category in categories:
            rows.append({
                'category': category,
                'month': int(date_value.month),
                'day': int(date_value.day),
                'dayofweek': int(date_value.dayofweek),
                'weekofyear': get_week_of_year(date_value),
                'is_weekend': int(date_value.dayofweek in [5, 6]),
            })
    return pd.DataFrame(rows)


@app.route('/api/forecast/categories', methods=['POST'])
def category_forecast():
    payload = request.get_json(force=True)
    if not payload:
        return jsonify({'error': 'JSON payload required'}), 400

    try:
        start_date = pd.to_datetime(payload.get('start_date'), errors='raise')
        days = int(payload.get('days', 30))
        if days < 1 or days > 90:
            return jsonify({'error': 'days must be between 1 and 90'}), 400

        bundle = load_forecast_bundle()
        categories = payload.get('categories') or bundle['categories']
        allowed_categories = set(bundle['categories'])
        unknown_categories = [category for category in categories if category not in allowed_categories]
        if unknown_categories:
            return jsonify({'error': 'Unknown categories', 'categories': unknown_categories}), 400

        forecast_rows = build_forecast_rows(categories, start_date, days)
        predictions = bundle['model'].predict(forecast_rows[FORECAST_FEATURES])
        forecast_rows['predicted_quantity'] = predictions[:, 0].clip(min=0)
        forecast_rows['predicted_revenue'] = predictions[:, 1].clip(min=0)

        summary = (
            forecast_rows.groupby('category')
            .agg(
                predicted_quantity=('predicted_quantity', 'sum'),
                predicted_revenue=('predicted_revenue', 'sum'),
                avg_daily_quantity=('predicted_quantity', 'mean'),
                avg_daily_revenue=('predicted_revenue', 'mean'),
            )
            .reset_index()
        )

        quantity_75 = summary['predicted_quantity'].quantile(0.75)
        quantity_40 = summary['predicted_quantity'].quantile(0.40)

        results = []
        for item in summary.sort_values('predicted_revenue', ascending=False).to_dict(orient='records'):
            if item['predicted_quantity'] >= quantity_75:
                stock_priority = 'High'
            elif item['predicted_quantity'] >= quantity_40:
                stock_priority = 'Medium'
            else:
                stock_priority = 'Low'

            results.append({
                'category': item['category'],
                'predicted_quantity': round(float(item['predicted_quantity']), 2),
                'predicted_revenue': round(float(item['predicted_revenue']), 2),
                'avg_daily_quantity': round(float(item['avg_daily_quantity']), 2),
                'avg_daily_revenue': round(float(item['avg_daily_revenue']), 2),
                'stock_priority': stock_priority,
            })

        return jsonify({
            'start_date': start_date.strftime('%Y-%m-%d'),
            'days': days,
            'categories': results,
            'totals': {
                'predicted_quantity': round(float(summary['predicted_quantity'].sum()), 2),
                'predicted_revenue': round(float(summary['predicted_revenue'].sum()), 2),
            },
            'model_metrics': bundle.get('metrics', {}),
        })
    except Exception as ex:
        return jsonify({'error': 'Category forecast failed', 'details': str(ex)}), 500


@app.route('/api/forecast/info', methods=['GET'])
def forecast_info():
    bundle = load_forecast_bundle()
    return jsonify({
        'model': 'Category demand and revenue forecast',
        'features': FORECAST_FEATURES,
        'targets': bundle.get('targets', ['quantity', 'revenue']),
        'categories': bundle.get('categories', []),
        'metrics': bundle.get('metrics', {}),
    })


if __name__ == '__main__':
    load_forecast_bundle()
    app.run(host='0.0.0.0', port=5000, debug=True)
