import os

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import ExtraTreesRegressor, GradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.multioutput import MultiOutputRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


BASE_DIR = os.path.dirname(__file__)
DATA_PATH = os.path.join(BASE_DIR, "customer_shopping_data.xlsx")
MODEL_PATH = os.path.join(BASE_DIR, "category_forecast_model.pkl")
RESULTS_PATH = os.path.join(BASE_DIR, "category_forecast_model_results.csv")
FORECAST_OUTPUT_PATH = os.path.join(BASE_DIR, "category_forecast_output.csv")

FEATURE_COLUMNS = ["category", "month", "day", "dayofweek", "weekofyear", "is_weekend"]
TARGET_COLUMNS = ["quantity", "revenue"]


def load_sales_data(file_path=DATA_PATH):
    df = pd.read_excel(file_path)
    df.columns = df.columns.str.strip().str.lower().str.replace(" ", "_")
    df = df.drop_duplicates()
    df["invoice_date"] = pd.to_datetime(df["invoice_date"], errors="coerce", dayfirst=True)
    df = df.dropna(subset=["invoice_date", "category", "quantity", "price"])
    df["unit_price"] = df["price"] / df["quantity"]
    df["revenue"] = df["price"]
    return df


def build_daily_category_dataset(df):
    daily = (
        df.groupby([pd.Grouper(key="invoice_date", freq="D"), "category"])
        .agg(quantity=("quantity", "sum"), revenue=("revenue", "sum"))
        .reset_index()
    )

    daily["month"] = daily["invoice_date"].dt.month
    daily["day"] = daily["invoice_date"].dt.day
    daily["dayofweek"] = daily["invoice_date"].dt.dayofweek
    daily["weekofyear"] = daily["invoice_date"].dt.isocalendar().week.astype(int)
    daily["is_weekend"] = daily["dayofweek"].isin([5, 6]).astype(int)
    return daily


def build_preprocessor():
    numeric_features = ["month", "day", "dayofweek", "weekofyear", "is_weekend"]
    categorical_features = ["category"]

    numeric_transformer = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
    ])

    categorical_transformer = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("onehot", OneHotEncoder(handle_unknown="ignore")),
    ])

    return ColumnTransformer(transformers=[
        ("num", numeric_transformer, numeric_features),
        ("cat", categorical_transformer, categorical_features),
    ])


def build_model(regressor):
    return Pipeline(steps=[
        ("preprocessor", build_preprocessor()),
        ("model", regressor),
    ])


def get_candidate_models():
    return {
        "Linear Regression": LinearRegression(),
        "Ridge Regression": Ridge(alpha=1.0),
        "Random Forest Regressor": RandomForestRegressor(
            n_estimators=250,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1,
        ),
        "Extra Trees Regressor": ExtraTreesRegressor(
            n_estimators=250,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1,
        ),
        "Gradient Boosting Regressor": MultiOutputRegressor(GradientBoostingRegressor(
            n_estimators=200,
            learning_rate=0.05,
            max_depth=3,
            random_state=42,
        )),
    }


def time_based_train_test_split(X, y, dates, test_size=0.2):
    ordered_index = dates.sort_values().index
    X_ordered = X.loc[ordered_index].reset_index(drop=True)
    y_ordered = y.loc[ordered_index].reset_index(drop=True)
    dates_ordered = dates.loc[ordered_index].reset_index(drop=True)

    split_index = int(len(X_ordered) * (1 - test_size))
    return (
        X_ordered.iloc[:split_index],
        X_ordered.iloc[split_index:],
        y_ordered.iloc[:split_index],
        y_ordered.iloc[split_index:],
        dates_ordered.iloc[:split_index],
        dates_ordered.iloc[split_index:],
    )


def evaluate_models(X_train, X_test, y_train, y_test):
    results = []
    trained_models = {}

    for name, regressor in get_candidate_models().items():
        model = build_model(regressor)
        model.fit(X_train, y_train)
        predictions = model.predict(X_test)

        quantity_mae = mean_absolute_error(y_test["quantity"], predictions[:, 0])
        revenue_mae = mean_absolute_error(y_test["revenue"], predictions[:, 1])
        quantity_rmse = np.sqrt(mean_squared_error(y_test["quantity"], predictions[:, 0]))
        revenue_rmse = np.sqrt(mean_squared_error(y_test["revenue"], predictions[:, 1]))
        quantity_r2 = r2_score(y_test["quantity"], predictions[:, 0])
        revenue_r2 = r2_score(y_test["revenue"], predictions[:, 1])

        results.append({
            "model": name,
            "quantity_mae": float(quantity_mae),
            "revenue_mae": float(revenue_mae),
            "quantity_rmse": float(quantity_rmse),
            "revenue_rmse": float(revenue_rmse),
            "quantity_r2": float(quantity_r2),
            "revenue_r2": float(revenue_r2),
            "average_r2": float((quantity_r2 + revenue_r2) / 2),
        })
        trained_models[name] = model

    results_df = pd.DataFrame(results).sort_values(
        by=["average_r2", "revenue_r2"],
        ascending=False,
    ).reset_index(drop=True)
    return results_df, trained_models


def build_future_forecast(best_model, categories, start_date, days=30):
    future_dates = pd.date_range(start=start_date, periods=days, freq="D")
    future_rows = []

    for future_date in future_dates:
        for category in categories:
            future_rows.append({
                "category": category,
                "month": int(future_date.month),
                "day": int(future_date.day),
                "dayofweek": int(future_date.dayofweek),
                "weekofyear": int(future_date.isocalendar().week),
                "is_weekend": int(future_date.dayofweek in [5, 6]),
            })

    future_df = pd.DataFrame(future_rows)
    predictions = best_model.predict(future_df[FEATURE_COLUMNS])
    future_df["predicted_quantity"] = np.clip(predictions[:, 0], 0, None)
    future_df["predicted_revenue"] = np.clip(predictions[:, 1], 0, None)

    summary = (
        future_df.groupby("category")
        .agg(
            predicted_quantity=("predicted_quantity", "sum"),
            predicted_revenue=("predicted_revenue", "sum"),
            avg_daily_quantity=("predicted_quantity", "mean"),
            avg_daily_revenue=("predicted_revenue", "mean"),
        )
        .sort_values("predicted_revenue", ascending=False)
        .reset_index()
    )

    quantity_75 = summary["predicted_quantity"].quantile(0.75)
    quantity_40 = summary["predicted_quantity"].quantile(0.40)

    def stock_priority(quantity):
        if quantity >= quantity_75:
            return "High"
        if quantity >= quantity_40:
            return "Medium"
        return "Low"

    summary["stock_priority"] = summary["predicted_quantity"].apply(stock_priority)
    return summary


def train_category_forecast_model():
    sales_df = load_sales_data()
    daily_df = build_daily_category_dataset(sales_df)

    X = daily_df[FEATURE_COLUMNS]
    y = daily_df[TARGET_COLUMNS]
    dates = daily_df["invoice_date"]
    categories = sorted(daily_df["category"].unique().tolist())

    X_train, X_test, y_train, y_test, train_dates, test_dates = time_based_train_test_split(X, y, dates)
    results_df, trained_models = evaluate_models(X_train, X_test, y_train, y_test)
    results_df.to_csv(RESULTS_PATH, index=False)

    best_model_name = results_df.iloc[0]["model"]
    best_model = trained_models[best_model_name]
    best_metrics = {
        "model": best_model_name,
        "quantity_mae": float(results_df.iloc[0]["quantity_mae"]),
        "revenue_mae": float(results_df.iloc[0]["revenue_mae"]),
        "quantity_rmse": float(results_df.iloc[0]["quantity_rmse"]),
        "revenue_rmse": float(results_df.iloc[0]["revenue_rmse"]),
        "quantity_r2": float(results_df.iloc[0]["quantity_r2"]),
        "revenue_r2": float(results_df.iloc[0]["revenue_r2"]),
        "average_r2": float(results_df.iloc[0]["average_r2"]),
        "training_rows": int(len(X)),
        "train_start_date": train_dates.min().strftime("%Y-%m-%d"),
        "train_end_date": train_dates.max().strftime("%Y-%m-%d"),
        "test_start_date": test_dates.min().strftime("%Y-%m-%d"),
        "test_end_date": test_dates.max().strftime("%Y-%m-%d"),
        "evaluation": "time_based_holdout_latest_20_percent",
    }

    model_bundle = {
        "model": best_model,
        "model_name": best_model_name,
        "categories": categories,
        "features": FEATURE_COLUMNS,
        "targets": TARGET_COLUMNS,
        "metrics": best_metrics,
    }
    joblib.dump(model_bundle, MODEL_PATH)

    future_start_date = daily_df["invoice_date"].max() + pd.Timedelta(days=1)
    future_summary = build_future_forecast(best_model, categories, future_start_date, days=30)
    future_summary.to_csv(FORECAST_OUTPUT_PATH, index=False)

    print("Category-wise demand forecast training complete")
    print(f"Dataset rows: {len(sales_df)}")
    print(f"Daily category rows: {len(daily_df)}")
    print(f"Train period: {best_metrics['train_start_date']} to {best_metrics['train_end_date']}")
    print(f"Test period: {best_metrics['test_start_date']} to {best_metrics['test_end_date']}")
    print()
    print("Model comparison:")
    print(results_df.to_string(index=False))
    print()
    print(f"Best model: {best_model_name}")
    print(f"Saved model: {MODEL_PATH}")
    print(f"Saved model comparison: {RESULTS_PATH}")
    print(f"Saved 30-day forecast output: {FORECAST_OUTPUT_PATH}")
    return model_bundle, results_df, future_summary


if __name__ == "__main__":
    train_category_forecast_model()
