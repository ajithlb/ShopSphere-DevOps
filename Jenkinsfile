
pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
    }

    environment {
        COMPOSE_PROJECT_NAME = 'ecommerce-devops'
    }

    stages {

        stage('Checkout') {
            steps {
                echo 'Checking out ShopSphere source code'
                checkout scm
            }
        }

        stage('Build Docker Images') {
            steps {
                echo 'Building Backend and Frontend images'
                sh 'docker compose build backend frontend'
            }
        }

        stage('Test Backend') {
            steps {
                echo 'Checking Python backend syntax'
                sh 'docker run --rm ecommerce-devops-backend python -m compileall -q .'
            }
        }

        stage('Test Frontend') {
            steps {
                echo 'Building React frontend'
                sh 'docker run --rm ecommerce-devops-frontend npm run build'
            }
        }

        stage('Deploy Application') {
            steps {
                echo 'Deploying ShopSphere application'

                withCredentials([
                    string(
                        credentialsId: 'shopsphere-db-password',
                        variable: 'MYSQL_ROOT_PASSWORD'
                    )
                ]) {
                    sh 'docker compose up -d backend frontend'
                }
            }
        }
    }

    post {
        success {
            echo 'ShopSphere CI/CD Pipeline completed successfully!'
        }

        failure {
            echo 'ShopSphere CI/CD Pipeline failed. Check console output.'
        }
    }
}
