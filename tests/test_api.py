"""Run with: python -m unittest discover -s tests -v (httpx required)."""
import unittest

from fastapi.testclient import TestClient
from api.main import app


class ModelApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.baseline = {
            "age": 29, "total_annual_income": 70000,
            "savings_rate": 0.18, "monthly_investment_amount": 500,
        }

    def test_health(self):
        self.assertEqual(self.client.get('/api/health').status_code, 200)

    def test_identical_profiles_have_zero_delta(self):
        result = self.client.post('/api/analyze', json={
            "baseline": self.baseline, "scenario": self.baseline,
        })
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["delta_percentage_points"], 0.0)
        self.assertEqual(result.json()["baseline_score"], result.json()["scenario_score"])

    def test_payload_validation(self):
        result = self.client.post('/api/analyze', json={
            "baseline": {**self.baseline, "age": 3}, "scenario": self.baseline,
        })
        self.assertEqual(result.status_code, 422)

    def test_scores_are_bounded(self):
        result = self.client.post('/api/analyze', json={
            "baseline": self.baseline,
            "scenario": {**self.baseline, "monthly_investment_amount": 800},
        })
        self.assertEqual(result.status_code, 200)
        self.assertGreaterEqual(result.json()["baseline_score"], 0)
        self.assertLessEqual(result.json()["scenario_score"], 100)


if __name__ == '__main__':
    unittest.main()
